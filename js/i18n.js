// 中英切换：页面代码照旧只写中文，这里在显示时换成英文。
// 词条表在 i18n/*.json：ui（界面整句和带 {n} 的句式）、name（人名、国名、地名）、text（大事和说明）、lore*（生平评价，用到才取）。
// 对外：window.I18N = { on, lang, t(中文), set('en'|'zh'), more(包名) }；没有译文的原样显示，并在页面上标出来。
import { get } from './net.js';
const Han = /[\u3400-\u9fff]/, EXT = /[\u3000-\u303f\uff00-\uffef]/, PU0 = 0xe000, KEY = 'qssp.lang', root = document.documentElement;
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || root.dataset.lang || 'zh'; } catch { return root.dataset.lang || 'zh'; } };
/** 长文只存校验码，不带中文原文：包小一半。算法和 tools/packs.py 一致 */
function code(s) { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); }
const H = new Map(), long = s => H.size && s.length > 1 ? H.get(code(s)) ?? (s.endsWith('。') ? undefined : H.get(code(s + '。'))?.replace(/\.$/, '')) : undefined;
class Dict extends Map { get(s) { return super.get(s) ?? long(s); } }
const D = new Dict(), N = new Map(), PAT = new Map(), got = new Set(); let memo = new Map(), lang = read() === 'en' ? 'en' : 'zh';

/* ---------- 词条表 ---------- */
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** 句式：按最长的一段固定文字的头两个字归类，查的时候只试可能对得上的 */
function pattern(zh, en) {
  const lits = zh.split(/\{\d+\*?\}/), ids = [...zh.matchAll(/\{(\d+)(\*?)\}/g)]; let best = ''; for (const l of lits) { const h = l.trim(); if (h.length > best.length) best = h; } if (!best) return;
  let re = '^' + esc(lits[0]).replace(/ /g, ' ?'); ids.forEach((m, i) => { re += (m[2] ? '(.+?)' : '((?:“[^”]*”|「[^」]*」|（[^（）]*）|[^，。；：！？])+?)') + (lits[i + 1] === ' ' ? ' ' : esc(lits[i + 1]).replace(/ /g, ' ?')); }); const p = { re: new RegExp(re + '$'), en, ids: ids.map(m => +m[1]), n: lits.join('').length, k: ids.length }; const key = best.slice(0, 2); (PAT.get(key) || PAT.set(key, []).get(key)).push(p);
}
function feed(kind, o) { if (kind === 'name') { for (const k in o) N.set(k, o[k]); } else for (const k in o) { if (/\{\d+\*?\}/.test(k)) pattern(k, o[k]); else D.set(k, o[k]); } }
/** 译文包是压缩过的，在浏览器里解开 */
const unzip = async s => new Response(new Blob([Uint8Array.from(atob(s), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
const base = new URL('../i18n/', import.meta.url), take = async (f, kind = f) => { if (got.has(f)) return false; got.add(f); try { let o = await get(new URL(f + '.json', base).href, null, f.startsWith('h/')); if (typeof o === 'string') o = await unzip(o); if (kind === 'hash') { for (const l of o.split('\n')) { const i = l.indexOf('\t'); H.set(l.slice(0, i), l.slice(i + 1)); } } else feed(kind, typeof o === 'string' ? JSON.parse(o) : o); return true; } catch (e) { got.delete(f); console.warn('i18n', f, e); return false; } };
const sorted = () => { for (const L of PAT.values()) L.sort((a, b) => b.n - a.n || a.k - b.k); memo = new Map(); };

/* ---------- 数字和年月 ---------- */
const MON = 'January February March April May June July August September October November December'.split(' '), ord = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const CN = { 零: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 }, cnum = s => { if (/^\d+$/.test(s)) return +s; if (s === '十') return 10; const m = /^([一二三四五六七八九])?十([一二三四五六七八九])?$/.exec(s); return m ? (m[1] ? CN[m[1]] : 1) * 10 + (m[2] ? CN[m[2]] : 0) : s in CN ? CN[s] : NaN; };
const big = x => { x = Math.round(x * 1e4) / 1e4; return x >= 1e9 ? +(x / 1e9).toFixed(2) + ' billion' : x >= 1e6 ? +(x / 1e6).toFixed(2) + ' million' : Math.round(x).toLocaleString('en-US'); };
const YR = '(公元前|公元|前)?(\\d{1,4})', yr = (p, y) => p === '公元前' || p === '前' ? `${y} BC` : p === '公元' && +y < 1000 ? `AD ${y}` : `${y}`;
const R1 = new RegExp(`^${YR} ?年$`), R2 = new RegExp(`^(约|大约|c\\.)?${YR} ?年? ?(?:[-–—~～]|到|至) ?${YR} ?年?$`), R3 = new RegExp(`^${YR} ?年 ?(闰)?(正|腊|[一二三四五六七八九十]+|\\d{1,2}) ?月(?: ?(\\d{1,2}|[一二三四五六七八九十]+) ?日)?(初|底|末|中旬|上旬|下旬)?$`), R4 = /^(农历)?(闰)?(正|腊|[一二三四五六七八九十]+|\d{1,2}) ?月(?: ?(\d{1,2}|[一二三四五六七八九十]+) ?日)?(初|底|末|中旬|上旬|下旬)?$/, PART = { 初: 'early ', 底: 'late ', 末: 'late ', 中旬: 'mid-', 上旬: 'early ', 下旬: 'late ' };
const mth = s => s === '正' ? 1 : s === '腊' ? 12 : cnum(s);
function num(s) {
  let m; if ((m = R1.exec(s))) return yr(m[1], m[2]);
  if ((m = R3.exec(s))) { const k = mth(m[4]), M = MON[k - 1]; if (!M) return null; const d = m[5] ? cnum(m[5]) : 0; return (m[6] ? PART[m[6]] : '') + (m[3] ? 'intercalary ' : '') + (d ? `${M} ${d}, ` : `${M} `) + yr(m[1], m[2]); }
  if ((m = R4.exec(s))) { const k = mth(m[3]), M = MON[k - 1]; if (!M) return null; const d = m[4] ? cnum(m[4]) : 0; return (m[5] ? PART[m[5]] : '') + (m[1] ? `${m[2] ? 'intercalary ' : ''}${ord(k)} lunar month${d ? `, day ${d}` : ''}` : d ? `${M} ${d}` : M); }
  if ((m = R2.exec(s))) { const bc = m[2] && m[2] !== '公元' && !m[4]; return (m[1] ? 'c. ' : '') + (bc ? `${yr('', m[3])} BC–AD ${m[5]}` : m[2] && m[2] !== '公元' ? `${m[3]}–${m[5]} BC` : `${m[3]}–${m[5]}`); }
  if ((m = /^前(\d{1,4})$/.exec(s))) return `${m[1]} BC`;
  if ((m = /^(公元前|公元|前)?(\d{1,4}) ?年? ?[-–—~～至到] ?(今|至今|现在)$/.exec(s))) return `${yr(m[1], m[2])}–present`;
  if ((m = /^(约|大约|将近|近|不到|超过|至少|最多)? ?(\d[\d,]*(?:\.\d+)?) ?(亿|千万|百万|万|千)?(多)? ?(人|名|个|位)?$/.exec(s))) { const x = parseFloat(m[2].replace(/,/g, '')) * ({ 亿: 1e8, 千万: 1e7, 百万: 1e6, 万: 1e4, 千: 1e3 }[m[3]] || 1); return ({ 约: 'about ', 大约: 'about ', 将近: 'nearly ', 近: 'nearly ', 不到: 'under ', 超过: 'over ', 至少: 'at least ', 最多: 'at most ' }[m[1]] || '') + (m[4] ? 'over ' : '') + (m[3] || /[,]/.test(m[2]) ? big(x) : m[2]); }
  if ((m = /^([\u3400-\u9fff]{1,5}) ?([+＋−-]?\d+)$/.exec(s))) { const a = D.get(m[1]) ?? N.get(m[1]); if (a != null) return `${a} ${m[2]}`; }
  if ((m = /^第? ?([一二三四五六七八九十]+|\d+) ?(次|世|代|任|届)?$/.exec(s)) && s[0] === '第') { const n = cnum(m[1]); if (n) return ord(n); }
  if ((m = /^(公元)?(前)?(\d{1,2})世纪(初|末|中叶|前期|后期)?$/.exec(s))) return ({ 初: 'early ', 末: 'late ', 中叶: 'mid-', 前期: 'early ', 后期: 'late ' }[m[4]] || '') + `${ord(+m[3])} century${m[2] ? ' BC' : ''}`;
  if ((m = /^(\d+)年代$/.exec(s))) return m[1] + 's'; if (s === '几百' || s === '几百人') return 'several hundred'; return null;
}

/* ---------- 名字 ---------- */
const splitAt = (s, c) => { const L = []; let d = 0, a = 0; for (let i = 0; i < s.length; i++) { const x = s[i]; if (x === '（' || x === '《' || x === '“') d++; else if (x === '）' || x === '》' || x === '”') d--; else if (!d && x === c) { L.push(s.slice(a, i)); a = i + 1; } } L.push(s.slice(a)); return L; };
const list = L => L.length < 2 ? L[0] : L.slice(0, -1).join(', ') + ' and ' + L.at(-1);
const plain = s => !Han.test(s), OK = s => s != null && !Han.test(s), PR = () => (PR.s && PR.d === D.size) ? PR.s : (PR.d = D.size, PR.s = new Set((D.get('~proper') || '').split('|'))), low = s => /^[A-Z][a-z]/.test(s) && !KEEP.test(s) && !PR().has(/^[A-Za-z]+/.exec(s)[0]) ? s[0].toLowerCase() + s.slice(1) : s, KEEP = /^(I |(?:East|South|Southeast|North|West|West and Central|Central) (?:Asia|Africa|America)|Claude|China|Chinese|Japan|Korea|India|Europe|Asia|Africa|America|Oceania|Mediterr|Eastern E|Western E|Britain|Roman|Christ|Islam|Buddh|Mongol|Great Wall|Win odds)/;
/** 摄政、权臣等人的头衔，在界面上直接接在名字后面 */
const titles = () => (titles.s && titles.d === D.size) ? titles.s : (titles.d = D.size, titles.s = new Set((D.get('~title') || '').split('|')));
/** 一个名字或一串名字；认不全就返回 null */
function noun(s, deep = 0) {
  if (plain(s)) return s; let v = N.get(s); if (v != null) return v; v = D.get(s); if (v != null) return low(v); v = num(s); if (v != null) return v; if (deep > 6) return null; let m;
  if (s.startsWith('《') && s.endsWith('》')) { const a = noun(s.slice(1, -1), deep + 1); return a && OK(a) ? a : null; }
  if ((m = /^「([^」]+)」$/.exec(s))) { const a = noun(m[1], deep + 1) ?? sent(m[1], deep + 1); return OK(a) ? `“${a.replace(/[“”"]/g, "'")}”` : null; }
  if ((m = /^(.+?)((?:、?(?:武力|统率|智谋|内政|魅力|识人|革新|仁德) \d+)+)$/.exec(s))) { const a = noun(m[1], deep + 1), b = m[2].split('、').filter(Boolean).map(x => noun(x, deep + 1)); if (OK(a) && b.every(OK)) return `${a} (${b.join(', ')})`; }
  if (/^(?:“[^”]+”|《[^》]+》|「[^」]+」){2,}$/.test(s)) { const A = s.match(/“[^”]+”|《[^》]+》|「[^」]+」/g).map(x => noun(x, deep + 1)); return A.every(OK) ? A.join(', ') : null; }
  if ((m = /^“([^”]+)”$/.exec(s))) { const a = noun(m[1], deep + 1) ?? sent(m[1], deep + 1); return OK(a) ? `“${a}”` : null; }
  if ((m = /^(.+?)（(.+)）$/.exec(s))) { const a = noun(m[1], deep + 1), b = a && (noun(m[2], deep + 1) ?? sent(m[2], deep + 1)); if (OK(a) && OK(b)) return `${a} (${b})`; }
  if ((m = /^(.+?) ?等 ?(\d+) ?(个州|国|人|处|位|家|地)?$/.exec(s))) { const L = splitAt(m[1], '、').map(x => noun(x, deep + 1)); if (L.every(OK)) return `${L.join(', ')} and others (${m[2]}${{ 个州: ' regions', 国: ' countries', 处: ' places', 地: ' places' }[m[3]] || ' in all'})`; }
  if ((m = /^(.*[\u3400-\u9fff]） ?|.*[\u3400-\u9fff]) (\d+)$/.exec(s))) { const a = noun(m[1], deep + 1); if (OK(a)) return `${a} ${m[2]}`; }
  { const T = titles(); for (let i = 2; i < s.length - 1; i++) if (T.has(s.slice(i).trim())) { const a = N.get(s.slice(0, i).trim()), b = a && noun(s.slice(i).trim(), deep + 1); if (OK(a) && OK(b)) return `${a} (${low(b)})`; } }
  /* “国名 · 君主”先按两边带空格的圆点分开，名字里的“·”“、”不拆 */ if (s.includes(' · ')) { const Q = s.split(' · ').map(x => noun(x.trim(), deep + 1) ?? sent(x.trim(), deep + 1)); if (Q.every(OK)) return Q.join(' · '); }
  let L = splitAt(s, '、'); if (L.length > 1) { const last = L.pop(), z = last.indexOf('和') > 0 ? pair(last, '和', deep) : null; const A = L.map(x => noun(x, deep + 1)), B = z || [noun(last, deep + 1)]; if (A.every(OK) && B.every(OK)) return list([...A, ...B]); return null; }
  for (const c of ['和', '与']) if (s.indexOf(c) > 0) { const z = pair(s, c, deep); if (z) return list(z); }
  for (const c of ['·', '→', '／', '/']) if (s.indexOf(c) > 0) { const L = splitAt(s, c), Q = L.length > 1 ? L.map(x => noun(x.trim(), deep + 1) ?? (/ · /.test(s) ? sent(x.trim(), deep + 1) : null)) : []; /* 圆点都在括号、引号里时拆不开，再往下就会没完没了 */ if (Q.length > 1 && Q.every(OK)) return Q.join(/ · /.test(s) ? ' · ' : c === '·' ? ' – ' : c === '→' ? ' → ' : ' / '); }
  return null;
}
function pair(s, c, deep) { for (let i = s.indexOf(c); i > 0; i = s.indexOf(c, i + 1)) { const a = noun(s.slice(0, i), deep + 1); if (!OK(a)) continue; const r = s.slice(i + 1); if (!r) return null; const b = noun(r, deep + 1); if (OK(b)) return [a, b]; } return null; }

/** 地图名牌：“王莽 掌权”“桑特 首相”这类“人名 空格 身份”，身份的译法在词条“~:身份”里 */
function plate(s, deep) { const m = /^(\S.*) (\S+)$/.exec(s), w = m && D.get('~:' + m[2]); if (w == null) return null; const a = N.get(m[1]) ?? D.get(m[1]) ?? noun(m[1], deep + 1); return OK(a) ? (a + w).replace(') (', ', ') : null; }
/** 几样东西拼成的一行：“某年 大事”“某某在位，某某掌权”“某国攻取某地，某国退守某处”“约在此时，……” */
function joint(s, deep, lead = '') {
  let m = /^((?:公元前|公元|前)?\d+年) (\D.*)$/.exec(s); if (m && deep < 3) { const a = num(m[1]), b = D.get(m[2]) ?? N.get(m[2]) ?? sent(m[2], deep + 1); return a && OK(b) ? `${a}: ${cap(b)}` : null; }
  if ((m = /^从(?:有记录以来|(大约)?((?:公元前|公元)?\d+年)起)(?:没有政权控制|属于(.+?))(?:，直到今天|，到(大约)?((?:公元前|公元)?\d+年)(?:归(.+?)|无人控制))。?$/.exec(s))) { const by = x => { const n = noun(x, deep + 1); return OK(n) ? 'held by ' + n : null; }, none = "under no state's control", a = m[3] ? by(m[3]) : none, z = m[6] ? by(m[6]) : none; if (!a || !z) return null; return `${cap(a)} from ${m[2] ? (m[1] ? 'about ' : '') + num(m[2]) : 'the earliest records'} ${m[5] ? `until ${m[4] ? 'about ' : ''}${num(m[5])}, then ${z}` : 'to the present'}.`; }
  if ((m = lead.trim() && /^()([^ ，。]+) ([^。]+)$/.exec(s)) || (m = /^()([^，。]+)，([^，。]+在[位任]，[^，。]+)$/.exec(s))) { const a = N.get(m[2]), b = a && (N.get(m[3]) ?? D.get(m[3]) ?? joint(m[3], deep + 1) ?? noun(m[3], deep + 1)); if (OK(a) && OK(b)) return a + (lead.trim() ? ' · ' : ', ') + b; }
  if ((m = /^(.+?)(在位|在任)，([^，。]+)$/.exec(s))) { const a = plate(m[1] + ' ' + m[2], deep) ?? sent(m[1] + ' ' + m[2], deep + 1); if (!OK(a)) return null; for (let i = 1; i < m[3].length; i++) if (D.get('~:' + m[3].slice(i)) != null) { const b = plate(m[3].slice(0, i) + ' ' + m[3].slice(i), deep); if (OK(b)) return `${a}, ${b}`; } return null; }
  if ((m = /^约在此时，(.+)$/.exec(s)) && deep < 3) { const b = sent(m[1], deep + 1); return OK(b) ? `Around this time, ${low(b)}` : null; }
  return null;
}

/* ---------- 句子 ---------- */
function match(s, deep) {
  const seen = new Set(), C = []; for (let i = 0; i < s.length - 1; i++) { const L = PAT.get(s.substr(i, 2)); if (L && !seen.has(L)) { seen.add(L); C.push(...L); } } for (let i = 0; i < s.length; i++) { const L = PAT.get(s[i]); if (L && !seen.has(L)) { seen.add(L); C.push(...L); } }
  C.sort((a, b) => b.n - a.n || a.k - b.k); let part = null; for (const p of C) { const m = p.re.exec(s); if (!m) continue; let ok = true; const v = {}; for (let i = 0; i < p.ids.length; i++) { const x = m[i + 1].trim(), y = noun(x, deep + 1) ?? sent(x, deep + 1); if (!OK(y)) { ok = false; v[p.ids[i]] = y ?? x; if (part || x.length > 14) break; } else v[p.ids[i]] = y; } const out = () => p.en.replace(/\{(\d+)\}/g, (_, i) => v[i] ?? ''); if (ok) return out(); if (!part && Object.keys(v).length === p.ids.length && Object.values(v).join('').replace(/[^\u3400-\u9fff]/g, '').length <= 12) part = out(); } return part;
}
const EP = { '。': '.', '；': ';', '！': '!', '？': '?', '：': ':', '…': '…', '\n': '\n' };
/** 一句或几句；译不全的部分留中文 */
function sent(s, deep = 0) {
  if (plain(s)) return s; if (deep > 5) return s; let v = D.get(s); if (v != null) return v; const lead = /^[\s\ue000-\uf8ff]*/.exec(s)[0], tail = /[\s\ue000-\uf8ff]*$/.exec(s.slice(lead.length))[0], core = s.slice(lead.length, s.length - tail.length);
  v = D.get(core); if (v == null) v = N.get(core); if (v == null) v = plate(core, deep) ?? num(core) ?? joint(core, deep, lead); if (v != null) return gap(lead, v) + v + gap(v, tail, 1); v = match(s, deep); if (OK(v)) return v; const part = v; if (lead && tail) { v = match(lead + core, deep); if (OK(v)) return v + gap(v, tail, 1); } if (lead || tail) { v = match(core, deep); if (OK(v)) return gap(lead, v) + v + gap(v, tail, 1); }
  v = noun(core); if (OK(v)) return gap(lead, v) + v + gap(v, tail, 1);
  const S = []; { let a = 0, d = 0; for (let i = 0; i < s.length; i++) { const x = s[i]; if ('“（《「'.includes(x)) d++; else if ('”）》」'.includes(x)) d--; else if (d <= 0 && (EP[x])) { let j = i; while (j + 1 < s.length && (EP[s[j + 1]] || '”）'.includes(s[j + 1]))) j++; S.push([s.slice(a, i), s.slice(i, j + 1)]); a = j + 1; i = j; } } if (a < s.length) S.push([s.slice(a), '']); }
  if (S.length > 1 || S[0][1]) { let out = ''; S.forEach(([b, e], i) => { const t = b.trim() ? sent(b, deep + 1) : b, p = [...e].map(x => EP[x] || { '”': '”', '）': ')' }[x] || x).join(''), st = !i || /[。！？\n]/.test(S[i - 1][1]); out += (i && !/\s$/.test(out) && t ? ' ' : '') + (st ? cap(t) : t) + p; }); return out; }
  const K = splitAt(s, '，'); if (K.length > 1) { const out = []; for (let i = 0; i < K.length;) { let hit = null, j = Math.min(K.length, i + 5); for (; j > i + 1; j--) { if (!i && j === K.length) continue; const b = K.slice(i, j).join('，'), t = D.get(b) ?? D.get('，' + b) ?? match(b, deep); if (OK(t)) { hit = t; break; } } if (hit == null) { j = i + 1; const b = K[i]; if (!b.trim()) hit = b; else { const q = D.get('，' + b); hit = q != null ? q.replace(/^, ?/, '') : sent(b, deep + 1); } } out.push(i && N.get(K[i]) == null ? low(hit) : hit); i = j; } return out.join(', ').replace(/, , /g, ', ').replace(/^, /, ', '); }
  if (/（.+）/.test(core)) { const m = /^(.*?)（(.+?)）(.*)$/.exec(s); if (m) { const a = m[1] ? sent(m[1], deep + 1) : '', b = noun(m[2]) ?? sent(m[2], deep + 1), c = m[3] ? sent(m[3], deep + 1) : ''; if ((OK(a) || OK(b))) return `${a}${a ? ' ' : ''}(${b})${c && !/^[,.;:]/.test(c) ? ' ' : ''}${c}`; } }
  return part ?? s;
}
const cap = s => s.replace(/^([\s“"(\[]*)([a-z])/, (_, a, b) => a + b.toUpperCase()), gap = (a, b, after) => after ? (b && !/^\s/.test(b) ? ' ' + b : b) : (a && !/\s$/.test(a) ? a + ' ' : a);
const fix = s => s.replace(/，/g, ', ').replace(/。/g, '. ').replace(/、/g, ', ').replace(/：/g, ': ').replace(/；/g, '; ').replace(/（/g, ' (').replace(/）/g, ') ').replace(/ +([,.;:!?)])/g, '$1').replace(/\( +/g, '(').replace(/ {2,}/g, ' ');
const isUp = s => /^[\s“(]*[a-z]/.test(s);
function t(s) { if (lang !== 'en' || s == null) return s; s = String(s); if (!Han.test(s) && !EXT.test(s)) return s; let v = memo.get(s); if (v != null) return v; if (memo.size > 60000) memo = new Map(); const a = /^\s*/.exec(s)[0], b = /\s*$/.exec(s)[0], c = s.trim(); v = sent(c); if (v.search(TAGS) >= 0) v = Han.test(v) ? t(untag(c)) : untag(v); { const x = nH(c), y = nH(v); if (y && (y > 14 || y > x * .45)) v = c; } if (I.miss && Han.test(v)) I.miss.add(c); v = v === c ? s : a + cap(tidy(v)) + b; memo.set(s, v); return v; }
/** 汉字个数：一句里剩下的中文太多，就整句留中文，不出半中半英 */
const nH = s => (s.match(/[\u3400-\u9fff]/g) || []).length;
const tidy = s => Han.test(s) ? s : fix(s).replace(/[“”]/g, '"').replace(/’/g, "'").trim(); /* 弯引号在中文字体里占一个全角 */

/* ---------- 页面 ---------- */
const TX = new WeakMap(), AT = new WeakMap(), BOX = new WeakMap(), ATT = ['title', 'aria-label', 'placeholder', 'alt', 'label'], SKIP = new Set(['NOSCRIPT', 'SCRIPT', 'STYLE', 'TEXTAREA', 'CODE']), INL = new Set('A B I EM SPAN SMALL STRONG BUTTON CITE U KBD ABBR SUP SUB LABEL IMG SVG INPUT TIME MARK Q CANVAS'.split(' '));
const zhOf = n => { const r = TX.get(n); return r && r.en === n.nodeValue ? r.zh : n.nodeValue; };
const keepZh = el => el.closest?.('[lang="zh"],[data-zh],.zhq');
function setText(n, zh, en) { if (n.nodeValue !== en) n.nodeValue = en; TX.set(n, { zh, en }); }
const inl = n => n.nodeType === 3 || n.nodeType === 8 || n.nodeType === 1 && INL.has(n.tagName.toUpperCase());
function flag(el, on) { if (!el || el.nodeType !== 1) return; if (on && el.textContent.trim().length === 1) on = false; /* 图章上的单个字当作图案 */ if (on) el.setAttribute('data-zhl', ''); else if (el.hasAttribute('data-zhl')) el.removeAttribute('data-zhl'); }
/** 一串连着的文字和行内元素：合成一句来译，再按英文语序放回去 */
function run(el, L) {
  const T = L.filter(n => n.nodeType === 3); if (!T.some(n => { const z = zhOf(n); return Han.test(z) || EXT.test(z); })) return; const kids = L.filter(n => n.nodeType === 1);
  if (!kids.length) { for (const n of T) { const z = zhOf(n); if (!Han.test(z) && !EXT.test(z)) continue; const e = t(z); setText(n, z, e); flag(el, Han.test(e)); } return; }
  const rec = BOX.get(el); if (rec && L.every(n => rec.now.includes(n)) && rec.now.every(n => n.parentNode === el) && T.every(n => { const r = TX.get(n); return r && r.en === n.nodeValue; })) return;
  const base = rec && rec.old.every(n => n.parentNode === el || !n.nodeValue) ? [...rec.old.filter(n => n.parentNode === el || n.nodeType === 3), ...L.filter(n => !rec.old.includes(n) && !rec.now.includes(n))] : L, old = base.map(n => n.nodeType === 3 ? [n, rec?.zh.get(n) ?? zhOf(n)] : [n, null]);
  let s = '', k = 0; const E = []; for (const [n, z] of old) if (n.nodeType === 3) s += z.replace(/\s+/g, ' '); else if (n.nodeType === 1) { s += String.fromCharCode(PU0 + k++); E.push(n); } const e = t(s); if (e === s) { flag(el, true); return; }
  const P = e.split(/([\ue000-\uf8ff])/), seen = new Set(); if (E.some((_, i) => !e.includes(String.fromCharCode(PU0 + i)))) { flag(el, true); for (const [n, z] of old) if (n.nodeType === 3 && Han.test(z)) setText(n, z, t(z)); return; }
  const frag = [], spare = old.filter(x => x[0].nodeType === 3).map(x => x[0]), zh = new Map(old.filter(x => x[0].nodeType === 3)); for (const p of P) { if (!p) continue; const c = p.charCodeAt(0); if (c >= PU0 && c < 0xf900) { const n = E[c - PU0]; if (n && !seen.has(n)) { seen.add(n); frag.push(n); } } else { const n = spare.shift() || document.createTextNode(''); n.nodeValue = p; TX.set(n, { zh: zh.get(n) ?? '', en: p }); frag.push(n); } }
  for (const n of spare) { n.nodeValue = ''; TX.set(n, { zh: zh.get(n) ?? '', en: '' }); } const end = L.at(-1).nextSibling; for (const n of [...frag, ...spare]) el.insertBefore(n, end); BOX.set(el, { old: old.map(x => x[0]), zh, now: [...frag, ...spare] }); flag(el, Han.test(e)); busy = true;
}
let busy = false;
function text(el) { if (el.classList?.contains('nb') && el.parentNode) { const q = el.parentNode; el.replaceWith(...el.childNodes); return text(q); } for (const x of el.children || []) if (x.classList.contains('nb')) x.replaceWith(...x.childNodes); /* 名字和标点粘在一起的外壳只对中文有用 */ if (SKIP.has(el.tagName) || keepZh(el) || /seal|stamp/.test(el.className) && zhOf(el.firstChild || el)?.trim().length === 1) return; let L = []; const flush = () => { if (L.length) run(el, L); L = []; }; for (const n of [...el.childNodes]) if (inl(n)) L.push(n); else flush(); flush(); }
function attrs(el) { let r = AT.get(el); for (const a of ATT) { const v = el.getAttribute(a); if (v == null) continue; if (r?.[a]?.en === v) continue; if (!Han.test(v) && !EXT.test(v)) continue; const e = t(v); (r ||= {})[a] = { zh: v, en: e }; AT.set(el, r); if (e !== v) el.setAttribute(a, e); } }
function tree(el) { if (el.nodeType !== 1) return; if (el.namespaceURI?.endsWith('svg') && el.tagName === 'path') return; const W = document.createTreeWalker(el, 1), S = new Set(); let n = el; do { attrs(n); for (let c = n.firstChild; c; c = c.nextSibling) if (c.nodeType === 3 && (Han.test(c.nodeValue) || EXT.test(c.nodeValue))) { S.add(n); break; } } while ((n = W.nextNode())); for (const e of S) text(e); }
const mo = new MutationObserver(R => { if (lang !== 'en') return; const A = new Set(), B = new Set(); for (const r of R) { if (r.type === 'attributes') attrs(r.target); else if (r.type === 'characterData') { const n = r.target; if (TX.get(n)?.en !== n.nodeValue && n.parentElement) B.add(n.parentElement); } else for (const n of r.addedNodes) { if (n.nodeType === 1) { if (n.isConnected) A.add(n); } else if (n.nodeType === 3 && n.parentElement && TX.get(n)?.en !== n.nodeValue) B.add(n.parentElement); } } for (const e of A) { let p = e.parentElement, in2 = false; for (let i = 0; p && i < 40; p = p.parentElement, i++) if (A.has(p)) { in2 = true; break; } if (!in2) { tree(e); if (e.parentElement && inl(e)) B.add(e.parentElement); } } for (const e of B) if (e.isConnected && [...e.childNodes].some(n => n.nodeType === 3 && Han.test(n.nodeValue) && TX.get(n)?.en !== n.nodeValue)) text(e); });
const watch = () => mo.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATT });
function back() { const W = document.createTreeWalker(root, 5); const T = [], E = []; let n; while ((n = W.nextNode())) (n.nodeType === 3 ? T : E).push(n); for (const e of E) { const b = BOX.get(e); if (b && b.old.every(x => x.parentNode === e)) { const end = [...e.childNodes].filter(x => b.now.includes(x)).at(-1)?.nextSibling || null; for (const x of b.old) e.insertBefore(x, end); } BOX.delete(e); const r = AT.get(e); if (r) { for (const a in r) if (e.getAttribute(a) === r[a].en) e.setAttribute(a, r[a].zh); AT.delete(e); } e.removeAttribute('data-zhl'); } for (const x of T) { const r = TX.get(x); if (r && r.en === x.nodeValue) x.nodeValue = r.zh; TX.delete(x); } }

/* ---------- 画布 ---------- */
const CP = CanvasRenderingContext2D.prototype; for (const f of ['fillText', 'strokeText', 'measureText']) { const o = CP[f]; CP[f] = function (s, ...a) { return o.call(this, lang === 'en' && String(s).length > 1 ? t(s) : s, ...a); }; } // 单个汉字是图章，保留原样

/* ---------- 切换 ---------- */
const ON = new Set(), tell = () => { root.lang = lang === 'en' ? 'en' : 'zh-Hans'; root.dataset.lang = lang; for (const f of ON) try { f(lang); } catch (e) { console.error(e); } dispatchEvent(new Event('resize')); dispatchEvent(new CustomEvent('langchange')); };
let title0 = document.title; const names = () => { document.title = t(title0); };
async function start() { await take('ui'); sorted(); tree(document.body); names(); root.dataset.i18n = 'ok'; for (const f of ['name', 'text', 'h/tags', ...want]) more(f); }
/** 要用到某个人物包或地方包时叫一声；中文时先记下，切到英文再取。返回的承诺在译文到位后完成 */
const want = new Set(), more = f => take(f, f.startsWith('h/') ? 'hash' : f).then(ok => { if (ok && lang === 'en') { sorted(); again(); } return ok; }), pack = f => { want.add(f = 'h/' + f); return lang === 'en' ? more(f) : Promise.resolve(false); };
/** 新到一包译文：把还留着中文的地方重译一遍 */
function again() { for (const e of document.querySelectorAll('[data-zhl]')) { const b = BOX.get(e); if (b) { for (const x of b.old) if (x.parentNode === e || x.nodeType === 3) e.appendChild(x); for (const [x, z] of b.zh) { x.nodeValue = z; TX.delete(x); } BOX.delete(e); } else for (const x of e.childNodes) if (x.nodeType === 3) { const r = TX.get(x); if (r) { x.nodeValue = r.zh; TX.delete(x); } } text(e); } for (const e of document.querySelectorAll('[title],[aria-label],[placeholder],[alt]')) { const r = AT.get(e); if (r) { for (const a in r) if (Han.test(r[a].en) && e.getAttribute(a) === r[a].en) { e.setAttribute(a, r[a].zh); delete r[a]; } } attrs(e); } names(); for (const f of ON) f(lang); dispatchEvent(new Event('resize')); }
async function set(l) { if (l === lang) return; try { localStorage.setItem(KEY, JSON.stringify(l)); } catch { /* 存不下便罢 */ } if (l === 'en') { lang = 'en'; await start(); } else { mo.takeRecords(); lang = 'zh'; back(); document.title = title0; } mo.takeRecords(); tell(); btn(); }
function btn() { for (const b of document.querySelectorAll('[data-lang-set]')) b.setAttribute('aria-pressed', b.dataset.langSet === lang); }
document.addEventListener('click', e => { const b = e.target.closest?.('[data-lang-set]'); if (b) set(b.dataset.langSet); });
/** 英文界面下的搜索：名字对应的英文（去掉空格、标点和声调符号），以及某段中文的英文里有没有所搜的词 */
const sm = s => s.toLowerCase().normalize('NFD').replace(/đ/g, 'd').replace(/[^a-z0-9]/g, ''), zk = s => s.toLowerCase().replace(/[\s·・_\-—、，,.（）()／/]/g, ''), NZ = new Map();
function en(s) { if (lang !== 'en' || !s) return ''; const v = N.get(s); if (v != null) return sm(v); if (NZ.n !== N.size) { NZ.n = N.size; NZ.clear(); for (const [k, v] of N) { const z = zk(k); if (z !== k) NZ.set(z, v); } } return sm(NZ.get(s) || ''); }
const has = (s, q) => lang === 'en' && !!s && !Han.test(q) && sm(q).length > 1 && sm(t(s)).includes(sm(q));
/** 同名两地（东京、庆州、济州……）：英文界面下给地名末尾加一个看不见的地区记号，词典里带记号的词条另有译名；up：这是上级政区名，记号写两遍 */
const TAG = { cn: '\u200b', kr: '\u200c', jp: '\u200d', se: '\u2060' }, TAGS = /[\u200b-\u200d\u2060]/g, CC = { 'kr._ds': 'jp', 'kr._jz': 'cn', 'kr._jd': 'cn', 'kr.yj': 'cn' };
const untag = s => typeof s === 'string' ? s.replace(TAGS, '') : s, at = (id, n, up) => { if (lang !== 'en' || !n) return n; const g = TAG[CC[id] || String(id).split('.')[0]]; return !g ? n : up && N.has(n + g + g) ? n + g + g : N.has(n + g) ? n + g : n; };
const I = window.I18N = { at, untag, get lang() { return lang; }, get on() { return lang === 'en'; }, t, set, change: f => ON.add(f), more, pack, noun: s => noun(s), en, has, now: el => { if (lang === 'en' && el) tree(el); return el; } };
const go = () => { btn(); watch(); if (lang === 'en') { root.lang = 'en'; root.dataset.lang = 'en'; start(); } }; go(); export { t, I };
