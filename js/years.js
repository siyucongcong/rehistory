// 逐年疆域：每个州从公元前 1250 年到 2026 年每一次易主的年份。据 32 幅历史地图、历代沿革与大事年表连成（data/years.json）
import { seatRow } from './seat.js';
import { W, nameAt, rawAt } from './world.js';
import { popOf } from './land.js';
import { ys } from './text.js';
import { zones, seats, cut, setSide, curve } from './front.js';
import { proj } from './proj.js';

export const Y0 = -1250, Y1 = 2026;
/** pol：[{i, n 国名, c 色, g 同一系的国号, tribe 部落与散邦}]；at[州]：{y:[年], k:[归属], q:[年份是否估计]}；first[国] 这一系的国号最早出现在哪年 */
export const Y = { pol: [], at: [], log: [], years: [], by: new Map(), first: [], ready: false };
/** 补充的大事：ev [年, 是否重要节点, 名称, 说明, 出处, 地区]；fr[年] 年内分步的战局 [{n 名称, all 管到的州, sc 几组州, s:[[日期, 说明, [[国名, 州]…], {z 战线与圈地, a 进军, p 地名}, 月日]…]}]；rule 某国历任当政者 [起, 止, 人物号或 =姓名]；end 某国退场时的说法，没有则写“灭亡”；say 某年某两国之间的变化另有说法：{'年|失地者|得地者': 句子，{T} 得地者 {F} 失地者 {L} 各州；'得地者<失地者': 独立|成立|改名} */
export const ANN = { ev: [], fr: {}, rule: {}, end: {}, say: {} };
export const setAnnal = d => { Object.assign(ANN, d); FO.clear(); };
/** 某年的一场战局 F 走到第 s 步（最后一步即年末）：{own 各州归属, cut 切开的州界（没有战线则空）, a 进军路线, p 地名}。
 *  同一年别处还有战局的，走到同一天为止；各战局管到的州之外，年末以前仍是上年的样子 */
const FO = new Map();
export function frontAt(y, F, s) {
  const key = y + F.n + s; if (FO.has(key)) return FO.get(key); const A = ANN.fr[y], end = s >= F.s.length - 1, day = F.s[s][4], id = n => n === '=' ? -1 : Y.pol.findIndex(p => p.n === n), was = ownAt(step(y, -1)), now = ownAt(y), base = end ? now.slice() : was.slice(), zs = [], g = F.s[s][3] || {};
  for (const W1 of A) {
    let j = -1; if (W1 === F) j = s; else W1.s.forEach((q, i) => { if (q[4] <= day || end) j = i; }); const last = j === W1.s.length - 1, z = j >= 0 ? W1.s[j][3]?.z : ANN.fr[step(y, -1)]?.find(q => q.n === W1.n)?.s.at(-1)[3]?.z; for (const i of W1.all) base[i] = last && !z ? now[i] : was[i]; if (last && !z) continue;
    for (let i = 0; i <= j; i++) for (const [n, L] of W1.s[i][2]) { const k = id(n); if (typeof L === 'string') { const o = id(L.slice(1)); base.forEach((v, c) => { if (v === o) base[c] = k; }); } else for (const c of L) base[c] = k; }
    for (const [k, l, r, p, sc, q] of z || []) zs.push({ k, l: id(l), r: id(r), p, s: sc < 0 ? null : W1.sc[sc], q });
  }
  const r = { own: base, cut: null, a: (g.a || []).map(([n, p, back]) => ({ k: id(n), p: curve(p, 8), back })), p: (g.p || []).map(([n, x, v, b]) => [n, ...proj(x, v), b]) };
  if (zs.length) { setSide(); const Z = zones(zs); r.own = seats(base, Z); r.cut = cut(base, r.own, Z); } if (FO.size > 40) FO.clear(); FO.set(key, r); return r;
}
/** 没有公元 0 年 */
export const step = (y, d) => { let v = y + d; if (y < 0 && v >= 0) v++; else if (y > 0 && v <= 0) v--; return v; };
export const span = (a, b) => b - a - (a < 0 && b > 0 ? 1 : 0);

export function setYears(d) {
  Y.pol = d.pol.map(([n, c, g, t], i) => ({ i, n, c, g: g || n, tribe: t })); Y.at = d.seq.map(s => { let y = Y0; const o = { y: [], k: [], q: [] }; for (let i = 0; i < s.length; i += 2) { y += s[i]; o.y.push(y); o.k.push(s[i + 1] < 0 ? -1 : s[i + 1] >> 1); o.q.push(s[i + 1] < 0 ? s[i + 1] + 2 : s[i + 1] & 1); } return o; });
  const by = new Map(); Y.at.forEach((o, i) => { for (let j = 1; j < o.y.length; j++) { const y = o.y[j]; let L = by.get(y); if (!L) by.set(y, L = []); L.push([i, o.k[j - 1], o.k[j], o.q[j]]); } }); Y.by = by; Y.first = Y.pol.map(() => Y1 + 1); for (const o of Y.at) o.k.forEach((k, j) => { if (k >= 0 && o.y[j] < Y.first[k]) Y.first[k] = o.y[j]; }); { const g = new Map(); for (const p of Y.pol) g.set(p.g, Math.min(g.get(p.g) ?? 9e9, Y.first[p.i])); for (const p of Y.pol) Y.first[p.i] = g.get(p.g); } Y.years = [...by.keys()].sort((a, b) => a - b); Y.log = []; memo.clear(); Y.ready = true;
}
/** 某州某年归谁（国号序号，-1 为无主） */
export const ownOf = (i, y) => { const o = Y.at[i]; let r = -1; for (let j = 0; j < o.y.length && o.y[j] <= y; j++) r = o.k[j]; return r; };
export function ownAt(y) { const a = new Int16Array(Y.at.length); for (let i = 0; i < a.length; i++) a[i] = ownOf(i, y); return a; }
/** 某州当前归属从哪年起、是不是估计 */
export const since = (i, y) => { const o = Y.at[i]; let j = 0; while (j + 1 < o.y.length && o.y[j + 1] <= y) j++; return { y: o.y[j], q: o.q[j], first: !j }; };
/** 下一个有领土变化的年份；L 为只看哪些州 */
export function nextYear(y, zone, d = 1) { const A = Y.years; if (d > 0) { for (const v of A) if (v > y && (!zone || Y.by.get(v).some(c => zone.has(c[0])))) return v; return null; } for (let i = A.length - 1; i >= 0; i--) if (A[i] < y && (!zone || Y.by.get(A[i]).some(c => zone.has(c[0])))) return A[i]; return null; }

const memo = new Map();
/** 某国的都城：取最近一幅画有它的历史地图；没有则取人口最多的一州 */
export const capOf = (k, y, own) => seatOf(k, y, own)[0];
const spots = new Map(), spot = (s, k, y, own) => { let a = -1; for (const q of s[3].split(' ')) { const key = q + '@' + y; let L = spots.get(key); if (!L) { if (spots.size > 4000) spots.clear(); spots.set(key, L = W.p.map(p => p.i).filter(i => rawAt(i, y).n === q)); } for (const i of L) { if (!own || own[i] === k) return i; if (s[4] && a < 0) a = i; } } return a; };
/** [州, 是否确有其地, 是否寄居在别家地盘]：先查驻地表，再查历代都城年表（ANN.cap：{国名: [[起, 止, 州]…]}），再取最近一幅画有它的历史地图；都不在名下则取人口最多的一州 */
export function seatOf(k, y, own) {
  const n = Y.pol[k]?.n, r = seatRow(n, y); if (r) { const i = spot(r, k, y, own); if (i >= 0) return [i, true, !!own && own[i] !== k]; }
  const c = ANN.cap?.[n]?.find(r => y >= r[0] && y <= r[1]); if (c && (!own || own[c[2]] === k)) return [c[2], true, false];
  let b = -1, bd = 1e9; if (!c) for (const nd of W.nodes) { const s = nd.st.find(s => s.n === n); if (s?.cap >= 0 && Math.abs(nd.y - y) < bd) { bd = Math.abs(nd.y - y); b = s.cap; } } if (!own || b >= 0 && own[b] === k) return [b, b >= 0, false];
  const p = popOf(y); b = -1; for (let i = 0; i < own.length; i++) if (own[i] === k && (b < 0 || p[i] > p[b])) b = i; return [b, false, false];
}
/** 某年的变化，按（得地者，失地者）并成条：[{y, to, from, L 州, q 估计, k 种类, w 分量}]
 *  种类：改号（同一系的改名）、代立（整国换了主人而得地者此前没有土地）、灭亡、新立、夺取、部落 */
export function moves(y) {
  let R = memo.get(y); if (R) return R; const C = Y.by.get(y); if (!C) return []; if (memo.size > 600) memo.clear();
  const a = ownAt(step(y, -1)), n0 = new Map(), n1 = new Map(), add = (m, k, d) => m.set(k, (m.get(k) || 0) + d), pop = popOf(y); for (const k of a) add(n0, k, 1); for (const [k, v] of n0) n1.set(k, v); for (const [, f, t] of C) { add(n1, f, -1); add(n1, t, 1); }
  const g = new Map(); for (const [i, f, t, q] of C) { const k = f * 4096 + t; let o = g.get(k); if (!o) g.set(k, o = { y, from: f, to: t, L: [], q: 0, p: 0 }); o.L.push(i); o.q += q; o.p += pop[i]; } let all = 0; for (const v of pop) all += v;
  R = [...g.values()].map(o => { const F = Y.pol[o.from], T = Y.pol[o.to], dead = o.from >= 0 && !n1.get(o.from), born = o.to >= 0 && !n0.get(o.to), had = n0.get(o.from) || 0; o.q = o.q > o.L.length / 2; o.dead = dead; o.born = born;
    o.k = !T ? '弃' : !F ? '新立' : F.g === T.g ? '改号' : F.tribe && T.tribe ? '部落' : born && o.L.length >= had * .6 ? '代立' : dead ? '灭亡' : born ? '新立' : '夺取';
    const cp = F && !F.tribe ? capOf(o.from, step(y, -1)) : -1; o.cap = cp >= 0 && o.L.includes(cp); o.w = o.L.length * .5 + 260 * o.p / all + (dead && !F?.tribe ? 2 + Math.min(4, had * .3) : 0) + (born && !T?.tribe ? 1.5 : 0) + (o.cap ? 3 : 0); if (o.k === '部落') o.w *= .15; else if (o.k === '改号') o.w *= .35; else if (T?.tribe) o.w *= .4; if (o.q) o.w *= .55; return o; }).sort((x, z) => z.w - x.w); const gone = new Map(); for (const m of R) if (m.dead) { const o = gone.get(m.from); if (!o || o.k !== '改号' && (m.k === '改号' || m.k === '代立' && o.k !== '代立')) gone.set(m.from, m); } for (const m of R) if (m.k === '灭亡' && gone.get(m.from) !== m) { m.k = '夺取'; m.dead = false; } /* 一国同年被几家分掉，灭亡只记一次；改了国号的不算灭亡 */ const top = new Map(); for (const m of R) if (m.born) { const o = top.get(m.to); if (!o || m.L.length > o.L.length) top.set(m.to, m); } for (const m of top.values()) { m.main = true; if (m.k === '灭亡' && m.from >= 0 && Y.pol[m.from].tribe) m.k = '新立'; } /* 新国家同年从几家手里得地，得地最多的那家算“母国” */ memo.set(y, R); return R;
}
/** 几个州怎么称呼：少则全列，多则举三个再报总数 */
export const landsOf = (L, y) => { const p = popOf(y), s = L.slice().sort((a, b) => p[b] - p[a]).map(i => nameAt(i, y).n), u = [...new Set(s)]; return u.length <= 3 ? u.join('、') : `${u.slice(0, 3).join('、')}等 ${L.length} 个州`; };
/** 由别国管着的地方（殖民地、占领区、总督区）：没有“灭亡”，只有“结束” */
const RUN = /^(?:[英法德美日俄苏意荷葡西比丹澳奥瑞罗芬摩以印]|希腊|新西兰|自由法国|轴心|盟军|协约国|同盟国|英法|美英|英埃|奥匈|阿曼|联合国军?)(?:属|占|管|控|共管)|(?:殖民地|总督辖?区|总督府|托管地|保护[国领地]|占领区|自治领)$/, runs = k => k >= 0 && RUN.test(Y.pol[k].n);
/** 一条变化写成一句话：[[文字|{k 国}]…] */
export function tell(m) {
  const F = m.from >= 0 ? { k: m.from } : null, T = m.to >= 0 ? { k: m.to } : null, L = landsOf(m.L, m.y), E = F && !Y.pol[m.from].tribe && m.dead ? ['，', F, ANN.end[Y.pol[m.from].n] || (runs(m.from) ? '到此结束' : '灭亡')] : [];
  const fn = F ? Y.pol[m.from].n : '', tn = T ? Y.pol[m.to].n : '', own = ANN.say[`${m.y}|${fn}|${tn}`] || ANN.say[`${m.y}|${fn}|*`] || ANN.say[`${m.y}|*|${tn}`]; /* * 表示这一年从某国分出（或并入某国）的都用同一句 */ if (own) return own.split(/(\{[TFL]\})/).map(x => x === '{T}' ? T : x === '{F}' ? F : x === '{L}' ? L : x);
  const how = m.born && F && T && ANN.say[Y.pol[m.to].n + '<' + Y.pol[m.from].n]; if (how) return how === '改名' ? [F, '改名', T, m.L.length > 3 ? `，辖 ${m.L.length} 个州` : ''] : m.k === '代立' || how === '成立' ? [T, how + '，取代', F, `，辖有${L}`] : [T, '脱离', F, `独立，辖有${L}`, ...E];
  const neo = m.main && !Y.pol[m.to].tribe && Y.first[m.to] === m.y; /* 头一回出现的国家才写“兴起、建立、分出” */ if (neo && F && !runs(m.to) && (Y.pol[m.from].tribe || /诸|先民/.test(Y.pol[m.from].n))) return [T, '在', F, `的土地上兴起，占有${L}`];
  switch (m.k) {
    case '弃': return [F, `失去${L}，当地不再有政权控制`]; case '改号': return [F, '此后称', T, m.L.length > 3 ? `，辖 ${m.L.length} 个州` : ''];
    case '代立': return [T, '取代', F, `，接管${L}`]; case '灭亡': if (neo) return runs(m.to) ? [T, '建立，从', F, `手中取得${L}`, ...E] : [T, '从', F, `分出，辖有${L}`, ...E]; return [T, runs(m.from) && !/占/.test(Y.pol[m.to].n) ? '接管' : '攻取', L, ...E.length ? E : ['，', F, '不再独立存在']];
    case '新立': return !neo && !(m.born && Y.pol[m.to].tribe) ? F ? [T, '从', F, `手中取得${L}`, ...E] : [T, `取得${L}`] : F ? runs(m.to) ? [T, '建立，从', F, `手中取得${L}`, ...E] : [T, '兴起，从', F, `手中占有${L}`, ...E] : [T, `兴起，占有${L}`]; case '部落': return [T, `取代`, F, `，活动于${L}`]; default: return neo && F && !Y.pol[m.from].tribe ? runs(m.to) ? [T, '建立，从', F, `手中取得${L}`, ...E] : [T, '从', F, `分出，辖有${L}`, ...E] : [T, '从', F, `手中取得${L}`, ...E];
  }
}
/** 同一国前后用过的国号：同一系，而且真的由前一个改成了后一个（多半的地方在同一年转过去）；唐的都护府算唐。部族和散邦不算，只是同名的也不算 */
let KIN = null; export function kinOf(k) {
  if (!KIN || KIN.of !== Y.pol) {
    const up = Y.pol.map((_, i) => i), top = i => { while (up[i] !== i) i = up[i]; return i; }, C = new Map(); KIN = { of: Y.pol, m: new Map() };
    for (const [y, L] of Y.by) for (const [, f, t] of L) if (f >= 0 && t >= 0 && f !== t && Y.pol[f].g === Y.pol[t].g && !Y.pol[f].tribe && !Y.pol[t].tribe) { const q = y + '/' + f + '/' + t; C.set(q, (C.get(q) || 0) + 1); }
    for (const [q, n] of C) { const [y, f, t] = q.split('/').map(Number); let had = 0, old = 0; for (const o of ownAt(step(y, -1))) { if (o === f) had++; else if (o === t) old++; } /* 分成两半的（395 年的罗马）两边都算 */ if (n >= had * (old ? .4 : .25)) up[top(f)] = top(t); }
    for (const p of Y.pol) if (/都护府$/.test(p.n)) { const m = Y.pol.find(q => q.n === p.g); if (m) up[top(p.i)] = top(m.i); }
    const G = new Map(); for (const p of Y.pol) { const r = top(p.i); G.get(r)?.push(p.i) || G.set(r, [p.i]); } for (const L of G.values()) { const sp = spans(); L.sort((a, b) => (sp[a]?.[0] ?? 9999) - (sp[b]?.[0] ?? 9999)); for (const i of L) KIN.m.set(i, L); }
  } return KIN.m.get(k) || [k];
}
/** 各国从哪年到哪年在图上：[起, 止]，止那年已经不在 */
let SP0 = null; export function spans() { if (SP0?.of === Y.pol) return SP0; SP0 = Y.pol.map(() => null); SP0.of = Y.pol; for (const o of Y.at) o.k.forEach((k, j) => { if (k < 0) return; const a = o.y[j], z = o.y[j + 1] ?? Y1 + 1, s = SP0[k]; if (!s) SP0[k] = [a, z]; else { if (a < s[0]) s[0] = a; if (z > s[1]) s[1] = z; } }); return SP0; }
/** 几个国号合起来看：{from 起, to 止, max 最多几州, at 哪年} */
export function lifeAll(L) { const S = new Set(L), c = new Map(), add = (y, d) => c.set(y, (c.get(y) || 0) + d); let a = null, z = null; for (const o of Y.at) o.k.forEach((v, j) => { if (!S.has(v)) return; const s = o.y[j], e = o.y[j + 1] ?? Y1 + 1; if (a == null || s < a) a = s; if (z == null || e > z) z = e; add(s, 1); add(e, -1); }); let n = 0, m = 0, at = a; for (const y of [...c.keys()].sort((p, q) => p - q)) { n += c.get(y); if (n > m) { m = n; at = y; } } return { from: a, to: z, max: m, at }; }
/** 某国从 y 往后还存在多久、疆域最大是哪年 */
export function lifeOf(k) { let a = null, z = null; const cnt = new Map(); Y.at.forEach(o => o.k.forEach((v, j) => { if (v !== k) return; const s = o.y[j], e = o.y[j + 1] ?? Y1 + 1; if (a == null || s < a) a = s; if (z == null || e > z) z = e; cnt.set(s, (cnt.get(s) || 0) + 1); cnt.set(e, (cnt.get(e) || 0) - 1); })); let n = 0, m = 0, my = a; for (const y of [...cnt.keys()].sort((p, q) => p - q)) { n += cnt.get(y); if (n > m) { m = n; my = y; } } return { from: a, to: z, max: m, at: my }; }

// —— 当年是谁在位 ——
const bare = s => s.replace(/[（(].*?[）)]/g, '').replace(/(大公国|苏丹国|共和国|酋长国|王国|公国|帝国|汗国|王朝|幕府|国|朝)$/, '');
/** 人物库里的国号与疆域表里的国号叫法不同者 */
const SAME = { 哈里发国: '正统哈里发 倭马亚', 阿契美尼德波斯: '波斯', '安息（帕提亚）': '安息 帕提亚', 萨珊波斯: '萨珊', 倭马亚王朝: '倭马亚', 塞琉古帝国: '塞琉古', 托勒密王朝: '托勒密埃及', 罗马共和国: '罗马', 罗马帝国: '罗马 罗马西部 罗马东部', 拜占庭帝国: '拜占庭 东罗马帝国 罗马东部', '法兰西（卡佩王朝）': '法兰西', '英吉利共和国': '英格兰', '契丹（辽）': '辽', '后金·清': '后金 清', '东汉·曹魏': '曹操', '东汉·孙氏江东': '孙权', '东汉·刘表': '刘表', 哈布斯堡帝国: '西班牙 哈布斯堡君主国', '普鲁士·德意志帝国': '普鲁士王国 德国', 德意志帝国: '德国', 纳粹德国: '德国', '奥地利·奥匈帝国': '奥地利帝国 奥匈帝国', '神圣罗马·奥地利': '哈布斯堡君主国', 大日本帝国: '日本', 江户幕府: '日本', '德川氏·江户幕府': '日本', 丰臣政权: '日本', 飞鸟朝: '日本 倭国', 平安朝: '日本', '帖木儿系·莫卧儿帝国': '莫卧儿 莫卧儿帝国', 德里苏丹国: '德里苏丹国', 西班牙帝国: '西班牙', 法兰西第一共和国: '法兰西第一帝国', 法兰西第三共和国: '法国', '自由法国／第五共和国': '自由法国 法国', '联合王国（汉诺威王朝）': '英国', '大不列颠（汉诺威王朝）': '大不列颠', 苏维埃俄国: '苏联', 沙皇俄国: '俄罗斯沙皇国 俄罗斯', 莫斯科大公国: '莫斯科', 却克里王朝: '暹罗', 卡扎尔王朝: '恺加王朝', 巴列维王朝: '伊朗 波斯', 高棉帝国: '真腊 高棉', 阮朝: '越南 阮朝', '中共·中华人民共和国': '中国', 土耳其共和国: '土耳其', 齐国: '齐', 秦国: '秦', 楚国: '楚', 晋国: '晋', 前赵: '汉赵', 胡夏: '夏', '晋（河东）': '晋（李克用） 晋（李存勖） 河东（李克用）', '杨吴（淮南）': '淮南（杨行密） 吴（杨行密） 杨吴', 马楚: '马楚 楚（马殷） 湖南（刘建锋、马殷）', 哲德沙尔: '阿古柏（哲德沙尔）', 马其顿帝国: '马其顿 亚历山大帝国', '奥斯曼侯国': '奥斯曼', '英属印度·国大党': '-', 更始汉: '更始' };
let RI = null, RP = null, RM = new Map();
function rix(people) {
  if (RI && RP === people) return RI; RP = people; RM = new Map(); RI = new Map(); const nm = new Map(), put = (s, k) => { let a = nm.get(s); if (!a) nm.set(s, a = []); a.push(k); }; for (const p of Y.pol) { put(p.n, p.i); const b = bare(p.n); if (b !== p.n && b.length > 1) put(b, p.i); }
  for (const p of people.values()) { if (p.role !== '君' || p.fic || p.own || !p.r) continue; const c = new Set(), s = p.st || ''; for (const x of SAME[s]?.split(' ') || [s, s.split(/[·／、]/).pop(), bare(s), p.n]) for (const k of nm.get(x) || []) c.add(k); for (const k of c) { let a = RI.get(k); if (!a) RI.set(k, a = []); a.push(p); } } return RI;
}
/** 某人做过哪几国的君主：Map(人物号 → [国号序号…]) */
let RO = null; export function realmsOf(people) {
  if (RO?.of === people) return RO; RO = new Map(); RO.of = people; const put = (id, k) => { if (!id || k < 0) return; const a = RO.get(id); if (!a) RO.set(id, [k]); else if (!a.includes(k)) a.push(k); }, by = new Map(Y.pol.map(p => [p.n, p.i])); for (const [k, L] of rix(people)) for (const p of L) put(p.id, k);
  for (const [n, L] of Object.entries(ANN.rule)) for (const r of L) put(r[2][0] === '=' ? named(r[2].slice(1), r[0], people).id : r[2], by.get(n) ?? -1); for (const nd of W.nodes) for (const s of nd.st) if (s.kid) put(s.kid, by.get(s.n) ?? -1); return RO;
}
/** 名单里只写了姓名的：人物库里恰有一位同名、当时在位的，就用那一位 */
let NM = null; function named(n, y, people) { if (!NM || NM.of !== people) { NM = new Map(); NM.of = people; for (const p of people.values()) { if (!p.r || p.fake) continue; const t = p.n.replace(/（.*?）$/, ''); (NM.get(t) || NM.set(t, []).get(t)).push(p); } } const C = (NM.get(n) || []).filter(p => p.r[0] <= y && p.r[1] >= y); return C.length === 1 ? { n: C[0].n, id: C[0].id } : { n, id: null }; }
/** 某国某年的君主：先认人物库，再认当年地图上写明的在位者；查不到返回 null。{n, id} */
/** 当时的叫法：前 27 年以前的奥古斯都写屋大维。ANN.was：{'国名|人物id': [止年, 叫法]} */
export const calledThen = (k, id, y) => { const w = ANN.was?.[Y.pol[k]?.n + '|' + id]; return w && y <= w[0] ? w[1] : ''; };
export function rulerOf(k, y, people) {
  const I = rix(people), key = k + '/' + y; if (RM.has(key)) return RM.get(key); if (RM.size > 4e3) RM.clear(); let r = null; const nd = W.nodes.find(n => n.y === y), st = nd?.st.find(s => s.n === Y.pol[k]?.n);
  const ru = ANN.rule[Y.pol[k]?.n]?.find(x => x[0] <= y && x[1] >= y)?.[2]; if (st?.king) r = { n: st.king, id: st.kid && people.has(st.kid) ? st.kid : null }; else if (ru) r = ru[0] === '=' ? named(ru.slice(1), y, people) : { n: calledThen(k, ru, y) || ANN.as?.[Y.pol[k].n + '|' + ru] || people.get(ru)?.n || '', id: ru } /* as：人物库里叫法不同的，照当地当时的称呼写 */; else { const C = (I.get(k) || []).filter(p => p.r[0] <= y && p.r[1] >= y).sort((a, b) => b.r[0] - a.r[0] || a.r[1] - b.r[1] || (b.fame || 0) - (a.fame || 0)); /* 起始年相同的，先离位的是前任 */ if (C.length) r = { n: calledThen(k, C[0].id, y) || C[0].n, id: C[0].id }; } if (r && !r.id) { const q = ANN.link?.[Y.pol[k]?.n]?.find(x => x[0] <= y && x[1] >= y)?.[2]; if (q && people.has(q)) r.id = q; } RM.set(key, r); return r;
}
