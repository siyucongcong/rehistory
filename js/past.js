// 回顾历史：拖动时间轴看每一年的真实疆域，按史实逐年重演；要调整布局再推演，就把这一刻的世界搬进自由编排（sync.js）。只画所选地区，其余盖上迷雾
import { W, nameAt, rawAt, nodeOf } from './world.js';
import { zoneOf, OLDTH } from './theatre.js';
import { Y, Y0, Y1, step, span, ownOf, ownAt, since, moves, tell, rulerOf, realmsOf, lifeOf, lifeAll, kinOf, spans, capOf, seatOf, ANN, frontAt } from './years.js';
import { hasAva } from './ava.js'; import { MapView } from './mapview.js';
import { Track } from './track.js'; import { Ruler, ZM } from './ruler.js'; import { noKing, landless, rankOf } from './seat.js'; import { pairOf, apart, tenno, colony, oversea } from './power.js';
import { modeCtl, landLens } from './modes.js';
import { put, bottom, textOf } from './logbook.js'; import { vput, vfill, vshow } from './vlist.js'; import { Sift, norm, score, said } from './sift.js';
import { db } from './data.js'; import { popOf } from './land.js'; import { Im, immersed, setImmersed, imButton, faceOf } from '../im/im.js'; import { castPast, view } from '../im/cast.js'; import { lockChip, pickLead, pickLock } from './follow.js';
import { openDossier } from './dossier.js'; import { pickNode, HOME } from './nodeline.js';
import { yr } from './text.js';
import { $, esc, seal, fseal, icon, seg, toast, sheet, closeSheets, setHost, sheetWidth, gutters, veiled, store, held, debounce, copy, breath } from './ui.js';

/** 可聚焦的地区 */
const AREA = [['all', '全世界'], ['ea', '东亚'], ['st', '草原和西域'], ['se', '东南亚'], ['sa', '南亚'], ['wa', '西亚和中亚'], ['em', '欧洲和地中海'], ['af', '非洲'], ['new', '南北美洲'], ['oc', '大洋洲'], ['old', '亚欧非']], AN = Object.fromEntries(AREA);
/** 历史节点属于哪个地区（第一个是自动聚焦时选的） */
const REG = { 中国: 'ea st', 草原: 'st ea', 日本: 'ea', 琉球: 'ea', 朝鲜半岛: 'ea', 越南: 'se', 东南亚: 'se', 南亚: 'sa', 波斯中亚: 'wa st', 两河近东: 'wa em', 埃及: 'em af wa', 阿拉伯: 'wa em', 奥斯曼: 'em wa', 希腊马其顿: 'em wa', 罗马: 'em', 拜占庭: 'em wa', 法兰西: 'em', 不列颠: 'em', 德意志奥地利: 'em', 伊比利亚: 'em', 意大利: 'em', 低地北欧: 'em', 东欧巴尔干: 'em', 俄罗斯: 'em st', 北美: 'new', 拉丁美洲: 'new', 非洲: 'af', 大洋洲: 'oc' };
const WREG = { cn: 'ea st', jp: 'ea', eu: 'em', wa: 'wa sa', ow: 'old em wa st ea', am: 'new', at: 'all new em', na: 'new', world: 'all ea em' };
const SP = [['慢', 1.9], ['中', 1], ['快', .42], ['很快', .14]];
const T = { y: 215, area: 'ea', auto: true, play: false, sp: 1, zm: 1, sel: -1, node: null, tab: 'log', all: false, /* 锁定的国家 */ ks: [], get lead() { return this.ks.length === 1 ? this.ks[0] : null; }, set lead(k) { this.ks = k == null ? [] : [k]; relock(); } };
let line = null; // 开着的历史节点时间轴
let root, map, modes, folded = false, trk, im = null, hooks = {}, timer = 0, drag = null, raf = 0, NODES = null;
let LV = 0, zk = {}; // 看战局时，战场所在的州一并揭开迷雾
const P = id => db.map.get(id), base = () => T.ks.length ? null : zoneOf(T.area), zone = () => { if (locked()) return null; /* 锁定以后不盖迷雾：邻国和对手也要看得见 */ const z = base(), F = z && T.st != null && front(); if (!F) return z; const k = T.area + '/' + T.y + '/' + F.n + '/' + LV; if (zk.k !== k) zk = { k, z: new Set([...z, ...F.see]) }; return zk.z; }, pol = k => Y.pol[k], fogged = i => { const z = zone(); return !!z && !z.has(i); }, inz = L => { const z = zone(); return !z || L.some(i => z.has(i)); };
const cy = y => Math.max(Y0, Math.min(Y1, y || 1));

// —— 重要历史节点 ——
function nodes() {
  if (NODES) return NODES; const L = []; for (const n of W.nodes) L.push({ id: 'm:' + n.y, y: n.y, n: n.t, q: n.d, g: '世界大势', who: n.st.map(s => s.kid).filter(Boolean), z: ['all'], k: 'map' });
  for (const r of db.reigns) L.push({ id: 'r:' + r.id, y: r.y, n: r.n, q: r.q, g: '王朝关头', who: [r.who], z: REG[r.reg]?.split(' ') || ['all'], k: 'reign', r }); for (const w of db.wars) L.push({ id: 'w:' + w.id, y: w.y, n: w.n, q: w.q, g: w.world ? '世界大战' : '关键战局', who: w.f.map(f => f.id), z: WREG[w.map]?.split(' ') || ['all'], k: 'war', w });
  for (const e of ANN.ev) if (e[1]) L.push({ id: 'e:' + e[0] + e[2], y: e[0], n: e[2], q: e[3], g: '重要事件', who: [], z: e[5].split(' '), k: 'ev' });
  for (const r of db.reigns) for (const v of r.ev || []) if (v.s >= 8 && v.d) L.push({ id: 'v:' + r.id + v.y + v.n, y: v.y, n: v.n, q: v.d, g: '重要事件', who: v.y <= r.till ? [r.who] : [], z: REG[r.reg]?.split(' ') || ['all'], k: 'ev', reg: r.reg });
  return NODES = L.sort((a, b) => a.y - b.y);
}
const seen = n => T.ks.length > 0 || T.area === 'all' || n.z.includes(T.area) || n.z[0] === 'all' || T.area === 'old' && n.z[0] !== 'new' && n.z[0] !== 'oc';
let nc = {}; const near = () => { if (nc.a !== T.area || nc.v !== LV) nc = { a: T.area, v: LV, L: nodes().filter(meets) }; return nc.L; }, meets = n => seen(n) && hit(n.y, tale(n));
/** 节点、节点里的事、补充的大事，写成判断和演出都用得上的样子 */
const tale = n => n.k === 'map' ? { n: n.n, t: n.n + '。' + n.q } : n.k === 'war' && !n.w.world ? { n: n.n + '之战', t: n.n + '。' + n.w.brief, k: '征', who: n.w.f[0]?.id, ids: n.w.f.map(f => f.id), z: n.z } : n.k === 'reign' ? { n: n.n, t: n.n, who: n.r.who, k: '机', z: n.z } : { n: n.n, t: n.n + '。' + (n.q || ''), who: n.who[0], ids: n.who, z: n.z };
const taleV = (n, v) => ({ n: v.n, t: v.n + '。' + v.d, k: v.k, who: v.y <= n.r.till ? n.r.who : null, z: n.z }), taleE = e => ({ n: e[2], t: e[2] + '。' + e[3], z: e[5].split(' ') });

// —— 锁定几个国家 ——
const locked = () => T.ks.length > 0; let HC = new Map(); const relock = () => { LV++; HC = new Map(); }, /* 连同改国号前后的 */ kins = () => [...new Set(T.ks.flatMap(kinOf))], isL = k => T.ks.some(q => kinOf(q).includes(k));
/** 换了年份，锁定的国家用当年的国号 */
function turn() { if (!T.ks.length) return; const c = new Map(); for (const k of own()) c.set(k, (c.get(k) || 0) + 1); T.ks = [...new Set(T.ks.map(k => kinOf(k).slice().sort((a, b) => (c.get(b) || 0) - (c.get(a) || 0) || (b === k) - (a === k))[0]))]; }
/** 某年的一件事，锁定以后还看不看：没有锁定就都看 */
const hit = (y, im) => { if (!locked()) return true; let H = HC.get(y); if (!H) HC.set(y, H = kins().filter(k => alive(k, y)).map(k => hitter(k, y))); return H.some(f => f({ im })); };
const OA = new Map(), ownY = y => { let a = OA.get(y); if (!a) { if (OA.size > 60) OA.clear(); OA.set(y, a = ownAt(y)); } return a; }, alive = (k, y) => ownY(y).includes(k) || ownY(step(y, -1)).includes(k) || [...landless(y)].includes(pol(k).n);

// —— 眼下所看的是史实、布局还是推演 ——
/** 年内分步的战线：只在看史实、且所看地区包括战场时才有；T.st 为走到第几步，空则是年末 */
const wars = (y = T.y) => { const L = ANN.fr[y]; if (!L) return []; const z = base(); const V = z ? L.filter(F => F.see.some(i => z.has(i))) : L; return locked() ? V.filter(F => F.s.some((_, i) => hit(y, { fr: { F, i } }))) : V; };
const front = (y = T.y) => { const L = wars(y); return L.find(F => F.n === T.war) || L[0] || null; };
const mid = () => { const F = T.st != null && front(); return F && T.st < F.s.length - 1 ? F : null; };
const stage = () => { const F = front(); return F ? frontAt(T.y, F, Math.min(T.st ?? F.s.length - 1, F.s.length - 1)) : null; };
let oc = {}; const own = () => { if (front()) return stage().own; if (oc.y !== T.y) oc = { y: T.y, a: ownAt(T.y) }; return oc.a; };
/** 某国此刻由谁当家 */
/** 名义在位者与实际掌权者并存；只有一人而资料有出入的，以在位者为准 */
const duo = (k, y = T.y) => k < 0 || pol(k).tribe ? null : pairOf(pol(k).n, y, db.map), lordOf = (k, y) => { const d = duo(k, y); return d && !d.act ? d.sit : rulerOf(k, y, db.map) || d?.act || null; };
/** 国名：地盘在权臣名下、名分属于朝廷的，写成“东汉（曹操）” */
const title = k => { const d = duo(k); return d?.of ? `${d.of}（${pol(k).n}）` : pol(k).n; };
/** 天皇那一枚头像的编号，不对应任何国家 */
const CROWN = 99999;
/** 头像角上的一个字 */
const mark = k => { const n = duo(k)?.of || pol(k).n; return /^[东西]汉$/.test(n) ? '汉' : [...n.replace(/^[（(].*?[）)]/, '')][0]; };
const king = k => k < 0 || pol(k).tribe ? null : lordOf(k, T.y);
/** 有事发生的年份，按聚焦的地区留存 */
let yc = {}; function years() {
  if (yc.a === T.area && yc.v === LV) return yc.L; const s = new Set(); if (locked()) { const z = base(), S = T.ks.length ? new Set(kins()) : null; for (const y of Y.years) if (Y.by.get(y).some(c => (!z || z.has(c[0])) && (!S || S.has(c[1]) || S.has(c[2])))) s.add(y); const X = ix(); for (const e of ANN.ev) if (!s.has(e[0]) && seenA(e) && hit(e[0], taleE(e))) s.add(e[0]); for (const [y, L] of X.v) if (!s.has(y) && L.some(([n, v]) => seen(n) && hit(y, taleV(n, v)))) s.add(y); for (const n of near()) s.add(n.y); for (const y in ANN.fr) if (!s.has(+y) && wars(+y).length) s.add(+y); } else { for (const y of Y.years) if (inz(Y.by.get(y).map(c => c[0]))) s.add(y); for (const e of ANN.ev) if (seenA(e)) s.add(e[0]); for (const n of near()) { s.add(n.y); for (const v of n.r?.ev || []) s.add(v.y); } } if (!locked()) s.add(Y1);
  yc = { a: T.area, v: LV, L: [...s].sort((a, b) => a - b) }; return yc.L;
}
const next = (y, d) => { const L = years(); let a = 0, b = L.length; while (a < b) { const c = a + b >> 1; if (d > 0 ? L[c] <= y : L[c] < y) a = c + 1; else b = c; } return d > 0 ? L[a] : L[a - 1]; };
const seenA = e => seen({ z: e[5].split(' ') });

// —— 解说 ——
const words = p => p.filter(x => x !== '').map(x => typeof x === 'string' ? x : { f: x.k, n: pol(x.k).n }), heavy = w => w >= 14 ? 5 : w >= 7 ? 4 : w >= 3.2 ? 3 : w >= 1.2 ? 2 : 1;
/** 某一年发生的事；有战线的年份先按日期写战局，走到最后一步才写其余的事 */
function lines(y, one) { const F = front(y); if (!F) return whole(y); const at = y === T.y && T.st != null ? T.st : F.s.length - 1, S = F.s.slice(one ? at : 0, at + 1).map(s => ({ im: { fr: { F, i: F.s.indexOf(s) } }, e: { y, u: 1 }, x: { w: 3, t: [{ b: s[0] }, '　' + s[1]] }, at: y })); return at === F.s.length - 1 ? [...S, ...whole(y)] : S; }
/** 按年分好的节点、节点里的事和补充的大事，免得每一年都从头找 */
let IX = null; const ix = () => { if (IX) return IX; const g = () => new Map(), add = (m, y, x) => { const a = m.get(y); a ? a.push(x) : m.set(y, [x]); }; IX = { n: g(), v: g(), a: g() }; for (const n of nodes()) { add(IX.n, n.y, n); if (n.k === 'reign') for (const v of n.r.ev || []) if (v.d) add(IX.v, v.y, [n, v]); } for (const e of ANN.ev) add(IX.a, e[0], e); return IX; };
/** all 为真时不分地区，各地的事都算 */
function whole(y, all) {
  const out = [], X = ix(), add = (x, im) => out.push({ e: { y, u: 1 }, x, at: y, im });
  for (const n of X.n.get(y) || []) { if (!all && !meets(n)) continue; const im = tale(n); if (n.k === 'map') add({ w: 4, t: [{ b: n.n }, '　' + n.q] }, im); else if (n.k === 'war' && !n.w.world) add({ w: 3, t: [{ b: n.n }, '　' + n.w.brief], shi: { d: n.w.hist, src: n.w.src } }, im); else if (n.k === 'reign') add({ w: 3, t: [{ b: n.n }, '　' + n.r.brief] }, im); }
  for (const e of X.a.get(y) || []) if (all || seenA(e) && hit(y, taleE(e))) add({ w: e[1] ? 3 : 2, t: e[6] ? [{ b: e[2] }] : [{ b: e[2] }, '　' + e[3]], src: e[4], yw: e[6] && { q: e[6], g: e[7], src: e[4] } }, taleE(e));
  const got = new Set(); for (const [n, v] of X.v.get(y) || []) { if (got.has(v.n) || !all && !(seen(n) && hit(y, taleV(n, v)))) continue; got.add(v.n); add({ w: v.s >= 8 ? 4 : v.s >= 6 ? 3 : 2, t: v.q ? [{ b: v.n }] : [{ b: v.n }, '　' + v.d], src: v.src, yw: v.q && v }, taleV(n, v)); }
  for (const m of moves(y)) if (all || inz(m.L) && hit(y, { m })) add({ w: heavy(m.w), t: [...m.q ? ['约在此时，'] : [], ...words(tell(m))] }, { m }); return out.sort((a, b) => b.x.w - a.x.w);
}
const ctx = { color: k => pol(k)?.c }, OPT = o => ({ yr, mo: () => '', ctx, ...o });
/** 右栏：停着看时列出近几十年的事，播放时逐年续写 */
let bk = ''; function book(force) {
  const el = $('#h-log', root); if (!el || held(el, book)) return; if (sf?.sel.length) return picked(el, force); el.classList.remove('sifted'); const key = [T.area, T.y, T.st, LV].join(); if (!force && key === bk) return; bk = key; el.classList.toggle('all', T.all); let L = [], n = 0, y = T.y;
  while (y != null && y >= Y0 && n < 26 && span(y, T.y) <= (locked() ? 400 : 160)) { const q = lines(y); if (q.length) { L.unshift(...q); n++; } const z = next(y, -1); if (z == null || z === y) break; y = z; }
  el.innerHTML = ''; put(el, L, OPT({ fast: 1, play: 1 })); if (!L.some(l => T.all || l.x.w > 1)) el.insertAdjacentHTML('beforeend', `<article class="none1"><p class="mut">${locked() ? '锁定的范围，到这一年为止没有记下大事。' : `这前后${AN[T.area]}没有记下大的疆域变化。`}</p></article>`);
}

// —— 右栏的筛选：搜君主、地名、国名，多选 ——
/** M 选中后符合的事（各年都有），all 是否连小事一起列，n 已写进右栏的条数，more 是否把很早的也写出来 */
let sf = null, SF = { M: null, all: true, n: 0, key: '', ver: 0, more: false }, EV = null, EVP = null;
/** 全部年份、全部地区的事，分小段算好，不卡住画面 */
const every = () => EVP ||= (async () => { const X = ix(), ys = [...new Set([...Y.years, ...X.n.keys(), ...X.v.keys(), ...X.a.keys(), ...Object.keys(ANN.fr).map(Number)])].filter(y => y >= Y0 && y <= Y1).sort((a, b) => a - b), L = []; let t = performance.now(); for (const y of ys) { for (const F of ANN.fr[y] || []) F.s.forEach((s, i) => L.push({ im: { fr: { F, i } }, e: { y, u: 1 }, x: { w: 3, t: [{ b: s[0] }, '　' + s[1]] }, at: y })); L.push(...whole(y, true)); if (performance.now() - t > 9) { await breath(); t = performance.now(); } } for (const l of L) { l.s = l.x.t.map(x => typeof x === 'string' ? x : x.b || x.n || '').join(''); l.q = norm(l.s); } return EV = L; })();
/** 单字国名要前后都像个国名才算（“项燕”不是燕国） */
const one = (n, t) => { const m = new RegExp(`(?:^|[，。、；：　与和被灭攻伐取破联向从为])${n}(?=[军朝国廷王帝将灭攻伐取兵破与和派迁，、。；]|$)|${n}(?=[军国王兵廷])`).exec(t); return m ? m.index + m[0].length - 1 : -1; };
const parts = n => n.split(/[·／]/).map(s => s.replace(/[（(].*?[）)]/g, '')).filter(Boolean), says = (n, t) => parts(n).some(x => x.length > 1 ? t.includes(x) : one(x, t) >= 0), clean = n => n.replace(/[（(].*?[）)]/g, '');
/** 某国某年当家的人：在位的与掌权的都算 */
const heads = (k, y) => { if (k < 0 || pol(k).tribe) return []; const d = duo(k, y); return [d?.sit?.id, d?.act?.id, rulerOf(k, y, db.map)?.id]; };
const tail = /(府|路|州|县|郡|道|省|城|镇)$/, bare = n => n.length > 2 ? n.replace(tail, '') : n;
/** 一项选择对应的判断：这件事与他（它）有没有关系 */
function about(o) {
  if (o.g === '君') {
    const p = P(o.key), R = realmsOf(db.map).get(p.id) || [], a = Math.min(p.y?.[0] ?? 9e9, p.r[0]) - 1, z = Math.max(p.y?.[1] ?? -9e9, p.r[1]) + 5, N = [clean(p.n), ...p.k.filter(x => x.length > 2)].map(norm).filter(x => x.length > 1), num = '一二三四五六七八九十', named = q => N.some(n => { for (let i = q.indexOf(n); i >= 0; i = q.indexOf(n, i + 1)) if (!num.includes(q[i + n.length] || '。') || num.includes(n.at(-1))) return true; return false; });
    return l => { const m = l.im, y = l.at; if (m.who === p.id || m.ids?.includes(p.id)) return true; if (y < a || y > z) return false; if (m.m) { const b = step(y, -1); return R.includes(m.m.to) && heads(m.m.to, y).includes(p.id) || R.includes(m.m.from) && (heads(m.m.from, y).includes(p.id) || heads(m.m.from, b).includes(p.id)); } return named(l.q) || R.some(k => says(pol(k).n, l.s) && heads(k, y).includes(p.id)); };
  }
  if (o.g === '国') { const S = new Set(Y.pol.filter(p => p.n === o.key).map(p => p.i)), { from, to } = o.life || lifeOf(Math.min(...S)); return l => l.im.m ? S.has(l.im.m.to) || S.has(l.im.m.from) : l.at >= from - 1 && l.at <= to + 1 && says(o.key, l.s); }
  const i = o.key, now = W.p[i].n; /* 同一个名字在不同年代指过不同的地方，只认当年叫这个名字的那一处 */
  return l => { const m = l.im, y = l.at; if (m.m) return m.m.L.includes(i); if (m.fr) { const s = m.fr.F.s[m.fr.i]; if (s[2].some(q => Array.isArray(q[1]) && q[1].includes(i))) return true; } for (const n of new Set([rawAt(i, y).n, rawAt(i, step(y, -1)).n, now])) { const b = norm(bare(n)); if (b.length < 2 || !l.q.includes(b)) continue; if (n !== now || rawAt(i, y).n === now || !W.p.some(p => p.i !== i && bare(rawAt(p.i, y).n) === bare(now))) return true; } return false; };
}
let PX = null, LX = null, KX = null; const seatOfP = new Map();
/** 某位君主治下的国家与都城 */
function homeOf(p) { let r = seatOfP.get(p.id); if (r) return r; r = { n: p.st || '', c: '' }; const [a, z] = p.r, ks = realmsOf(db.map).get(p.id) || []; out: for (const y of new Set([a + z >> 1, a, z].map(cy))) { const own = ownAt(y); for (const k of ks) { if (!heads(k, y).includes(p.id) || !own.includes(k)) continue; const c = seatOf(k, y, own)[0]; r = { n: p.st || pol(k).n, c: c >= 0 ? nameAt(c, y).n : '' }; break out; } } seatOfP.set(p.id, r); return r; }
const manOpt = p => { const h = homeOf(p); return { id: 'p' + p.id, g: '君', key: p.id, n: p.n, s: [h.n, h.c, p.r[0] === p.r[1] ? yr(p.r[0]) : `${yr(p.r[0])}至${yr(p.r[1])}`].filter(Boolean).join('，') }; };
const landOpt = (i, n = rawAt(i, T.y).n) => { const t = rawAt(i, T.y).n, k = own()[i], now = W.p[i].n, A = x => window.I18N ? I18N.at(W.p[i].id, x) : x; return { id: 'd' + i, g: '地', key: i, n: A(n), s: [t !== n ? `这一年叫${A(t)}` : now !== n ? `今${A(now)}` : '', k >= 0 ? `${pol(k).n}${king(k)?.n && king(k).n !== pol(k).n ? '，' + king(k).n : ''}` : '当时没有政权控制'].filter(Boolean).join('，') }; };
const landK = k => { const f = lifeOf(k); return { id: 'k' + pol(k).n, g: '国', key: pol(k).n, life: f, n: pol(k).n, s: f.from == null ? '' : `${yr(f.from)}至${f.to > Y1 ? '今' : yr(f.to)}` }; };
function options(q) {
  if (!q.trim()) { const L = states().filter(([k]) => !pol(k).tribe), M = [], D = []; for (const [k] of L) { for (const id of new Set(heads(k, T.y))) { const p = P(id); if (p && !p.fic && M.length < 8 && !M.some(o => o.key === id)) M.push(manOpt(p)); } const c = capOf(k, T.y, own()); if (c >= 0 && !fogged(c) && D.length < 6 && !D.some(o => o.key === c)) D.push(landOpt(c)); } return [[`${yr(T.y)}在位`, M], ['这一年的都城', D]]; }
  if (!PX) { const R = realmsOf(db.map); PX = db.list.filter(p => !p.fic && !p.own && p.r && p.r[1] >= Y0 && (p.role === '君' || R.has(p.id))).map(p => ({ p, k: [norm(clean(p.n)), norm(p.n), ...p.k, norm(p.id)], s: [norm(p.st)] })); LX = W.p.map(p => ({ i: p.i, L: [...new Set([p.n, ...(W.names[p.i] || []).map(e => e[1])])].filter(Boolean).map(n => ({ n, k: norm(n) })) })); KX = [...new Map(Y.pol.map(p => [p.n, p])).values()].map(p => ({ i: p.i, k: [norm(p.n), ...parts(p.n).map(norm)] })); }
  const w = q.trim().split(/\s+/), two = w.length > 1; const alive = p => p.r[0] <= T.y && p.r[1] >= T.y ? 6 : 0, top = (L, n) => L.filter(x => x.v > 0).sort((a, b) => b.v - a.v).slice(0, n), M = top(PX.map(x => ({ x, v: 0, a: score(q, x.k, x.s) || two && w.some(t => score(t, x.k) > 30) && score(q, x.k, [...x.s, norm(homeOf(x.p).c)]) })).map(o => ({ ...o, v: o.a && o.a + alive(o.x.p) + Math.min(8, x0(o.x.p)) })), 24), pp = popOf(T.y), mx = Math.max(...pp);
  const D = top(LX.map(({ i, L }) => { let b = 0, n = ''; const t = rawAt(i, T.y).n; for (const e of L) { const v = score(q, [e.k], own()[i] >= 0 ? [norm(pol(own()[i]).n), norm(king(own()[i])?.n)] : []) + (e.n === t ? 2 : 0); if (v > 2 && v > b) { b = v; n = e.n; } } return { i, n, v: b && b + pp[i] / mx * 4 }; }), 24), K = top(KX.map(x => ({ x, v: score(q, x.k) })), 10);
  return [['君主', M.map(o => manOpt(o.x.p)), M[0]?.v || 0], ['地名', D.map(o => landOpt(o.i, o.n)), D[0]?.v || 0], ['国家和政权', K.map(o => landK(o.x.i)), (K[0]?.v || 0) - 5]].sort((a, b) => b[2] - a[2]);
}
const x0 = p => (p.fame || 0) / 14;
/** 走到眼下这一刻为止的事 */
const past1 = l => l.at < T.y || l.at === T.y && (T.st == null || !front() || (l.im.fr ? l.im.fr.F !== front() || l.im.fr.i <= T.st : !mid())), big = l => SF.all || l.x.w > 1;
async function sift(L) {
  const v = ++SF.ver, was = SF.on; SF.on = L.length > 0; SF.M = null; if (SF.on && !was) SF.all = true; segs(); if (!SF.on) return book(true); if (EV) SF.M = sieve(L); else { book(true); await every(); if (v !== SF.ver) return; SF.M = sieve(L); } book(true);
}
const sieve = L => { for (const o of L) o.f ||= about(o); return EV.filter(l => L.some(o => o.f(l))); }, segs = () => { for (const b of root.querySelectorAll('#h-book [data-seg=all] button')) b.setAttribute('aria-pressed', !!b.dataset.v === (SF.on ? SF.all : T.all)); };
function picked(el, force) {
  el.classList.add('sifted'); el.classList.toggle('all', SF.all); if (!SF.M) { bk = ''; el.innerHTML = '<p class="mut sfm">正在查找有关的事。</p>'; return; }
  const V = SF.M.filter(big), up = V.filter(past1), nx = V[up.length] && V.find(l => !past1(l)), key = [sf.sel.map(o => o.id), SF.all, up.length].join(); if (!force && key === bk) return; const add = !force && T.play && up.length > SF.n && el.querySelector('article'); bk = key; el.querySelectorAll('.sfm').forEach(e => e.remove());
  if (!add) el.innerHTML = ''; put(el, add ? up.slice(SF.n) : up, OPT(add ? { play: 1, fast: T.sp > 1 } : { fast: 1, play: 1 })); SF.n = up.length;
  const n = V.length - up.length, who = esc(said(sf.sel)), none = V.length ? `到${esc(yr(T.y))}为止，还没有和${who}有关的事。` : SF.M.length ? `和${who}有关的只有 ${SF.M.length} 件小事，点“全部”可以看到。` : `没有找到和${who}有关的记录。`;
  el.insertAdjacentHTML('beforeend', `${up.length ? '' : `<p class="mut sfm">${none}</p>`}${nx ? `<div class="sfm"><button data-a="sfnext">${up.length ? '往后还有' : '后面有'} ${n} 件，看下一件（${esc(yr(nx.at))}）</button></div>` : ''}`); bottom(el);
}
/** 跳到某件事：自动换地区时，把地图换到事发的地方 */
function reach(l) { halt(); if (locked() && !hit(l.at, l.im)) { T.ks = []; relock(); toast('这件事不在锁定的范围里，已解除锁定'); } if (T.auto && !locked()) { const m = l.im.m, z = l.im.z, c = m ? m.L[0] : l.im.fr ? l.im.fr.F.see[0] : -1, a = base(); if (c >= 0 && a && !a.has(c)) T.area = (AREA.find(([k]) => k !== 'all' && k !== 'old' && zoneOf(k)?.has(c)) || ['all'])[0]; else if (z && !seen({ z })) T.area = z[0]; } const f = l.im.fr; if (f) T.war = f.F.n; T.y = l.at; T.st = f ? f.i : null; T.sel = -1; paint(); calmDown(); }

// —— 地图 ——
/** 进军路线用本国的颜色，压深一些才看得清 */
const dark = h => '#' + [1, 3, 5].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * .52).toString(16).padStart(2, '0')).join('');
let aimed = ''; /** 走进一场战局时把镜头移到战场，离开后回到全图；中途不打扰用户自己的缩放 */
/** 锁定国家时，镜头跟着疆域走：疆域出了画面，或在画面里显得太大太小，才挪。自己拖过地图的，十秒内不挪 */
let land0 = ''; const realm = () => { const S = new Set(kins()), L = []; own().forEach((k, i) => { if (S.has(k)) L.push(i); }); return L; };
function follow(force) {
  const C = realm(), key = [LV, C.length, C[0], C.at(-1), C.reduce((a, b) => a + b, 0)].join('/'); if (!C.length || !map.w || !map.k) return; if (T.play && immersed() && !force || im?.free) { land0 = ''; return; } if (key === land0) return; if (performance.now() - (map.hand || -1e9) < 1e4) { land0 = ''; return; }
  const moved = land0 && +land0.split('/')[0] === LV, S = new Set(C); land0 = key; for (const i of C) for (const j of W.touch[i] || []) S.add(j); let b = map.box(null, C), n = map.box(null, [...S].filter(i => W.p[i])); /* 四周留一圈，看得见邻国；邻国的州太大时不全收 */ const px = Math.max(26, (b[2] - b[0]) * .3), py = Math.max(16, (b[3] - b[1]) * .3); n = [Math.max(n[0], b[0] - px), Math.max(n[1], b[1] - py), Math.min(n[2], b[2] + px), Math.min(n[3], b[3] + py)]; if (n[2] < b[2] || n[0] > b[0]) n = [b[0] - px, b[1] - py, b[2] + px, b[3] + py];
  for (const [i, v] of [[0, 150], [1, 80]]) { const g = v - n[i + 2] + n[i]; if (g > 0) { n[i] -= g / 2; n[i + 2] += g / 2; } } const [L, R] = map.free(), w = map.w - L - R, h = Math.max(80, map.h - map.pad[0] - map.pad[1]), c = map.sx((b[0] + b[2]) / 2), hw = (b[2] - b[0]) * map.k / 2, y0 = b[1] * map.k + map.y, y1 = b[3] * map.k + map.y, inn = c - hw > L - 4 && c + hw < map.w - R + 4 && y0 > map.pad[0] - 4 && y1 < map.pad[0] + h + 4, r = Math.min(w * .93 / Math.max(24, n[2] - n[0]), h * .93 / Math.max(18, n[3] - n[1])) / map.k; if (inn && (!moved || r > .55 && r < 1.8)) return; map.look(n, T.play && !matchMedia('(prefers-reduced-motion: reduce)').matches ? Math.max(260, [900, 620, 420, 260][T.sp]) : 560);
}
function aim() { if (T.ks.length) { aimed = ''; follow(); return; } const F = T.st != null ? front() : null, k = F ? F.n + F.see.length : ''; if (k === aimed) return; aimed = k; if (T.play && immersed()) return; if (!F) { map.look(map.box(null, map.focus() || undefined)); return; } const S = F.see.filter(i => !fogged(i)); map.go(S, 600); }
/** 有画像的君主，在本国都城放一枚头像；都城在迷雾里就不画，免得像是人在别处；都城丢了，放在看得见的人口最多的州 */
function kings(a) {
  const by = new Map(), L = []; for (let i = 0; i < a.length; i++) { const k = a[i]; if (k < 0 || pol(k).tribe || fogged(i)) continue; const g = by.get(k); g ? g.push(i) : by.set(k, [i]); }
  for (const n of landless(T.y)) { const k = Y.pol.findIndex(p => p.n === n); if (k >= 0 && !by.has(k)) by.set(k, []); }
  const home = new Set(); for (const k of new Set(a)) if (k >= 0 && !pol(k).tribe && !oversea(pol(k).n)) { const d = duo(k); for (const q of d ? [d.sit, d.act] : [king(k)]) if (q?.id) home.add(q.id); }
  /* 一人兼数国之君：在次要的那几国，有代他管事的就只画那一位，没有就不画 */ const top = new Map(); for (const k of new Set(a)) if (k >= 0 && !pol(k).tribe && !colony(pol(k).n) && !oversea(pol(k).n)) { const d = duo(k), r = rankOf(pol(k).n, T.y); for (const q of d ? [d.sit, d.act] : [king(k)]) if (q?.id && !(top.get(q.id) >= r)) top.set(q.id, r); }
  let pp; for (const [k, g] of by) { /* 只露出香港或澳门这么一小块时不画头像，免得盖住地名 */ if (g.length && g.every(i => W.p[i].tiny)) continue; const pr = duo(k), rk = rankOf(pol(k).n, T.y), off = pr && rk < 99 && [pr.sit, pr.act].some(q => q.id && top.get(q.id) > rk); /* 殖民地只画总督；没有画像就不画，免得把宗主国的君主画到这里 */ if (pr && (off || colony(pol(k).n) || oversea(pol(k).n))) { const s = seatOf(k, T.y, a), g0 = pr.act; if (hasAva(g0?.id) && !(off && top.get(g0.id) > rk) && g.includes(s[0])) L.push({ i: k, cap: s[0], ch: mark(k), c: pol(k).c, n: `${g0.n} ${pr.w}`, p: g0.id, v: g.length, at: 1 }); continue; } if (oversea(pol(k).n)) { const q = (pr?.act || pr?.sit || king(k))?.id; if (home.has(q) || q && [-1, 1].some(d => Y.pol.some((p, j) => !p.tribe && !oversea(p.n) && rulerOf(j, T.y + d, db.map)?.id === q))) continue; } const r = pr?.act && hasAva(pr.act.id) ? pr.act : pr && hasAva(pr.sit.id) ? pr.sit : king(k); const far = pr?.act && apart(pol(k).n, T.y), who = far || !r && pr?.act ? pr.act : r, south = pol(k).n === '南朝', muro = pol(k).n === '室町幕府' && pr?.act; if (!who || !far && !south && !muro && !hasAva(who.id) || noKing(pol(k).n, T.y)) continue; const two = far ? { n: `${who.n} ${pr.w}`, held: pr.sit.id } : south ? { n: `${who.n} 南朝` } : pr?.act ? { n: `${pr.sit.n} ${pr.s}`.trim(), n2: `${pr.act.n} ${pr.w}`, p2: r === pr.act && hasAva(pr.sit.id) ? pr.sit.id : null, pr: 1 } : null; let [c, sure, guest] = seatOf(k, T.y, a); if (c >= 0 && fogged(c)) continue; if (!guest && !g.includes(c)) { if (!g.length) continue; sure = false; pp ||= popOf(T.y); c = g.reduce((x, y) => pp[y] > pp[x] ? y : x); } L.push({ i: k, cap: c, ch: mark(k), c: pol(k).c, n: who.n, p: hasAva(who.id) ? who.id : null, v: g.length, at: sure ? 1 : 0, ...two }); }
  const held = new Set(L.flatMap(q => q.pr ? [q.p, q.p2] : q.held ? [q.held] : [])), one = new Map(); for (const q of L) { if (!q.pr && q.p && held.has(q.p)) continue; const id = q.p || q.n, o = one.get(id); /* 一人兼数国之君：先看哪国是他常驻的 */ const d = !o ? 1 : rankOf(pol(q.i).n, T.y) - rankOf(pol(o.i).n, T.y); if (d > 0 || !d && (q.at > o.at || q.at === o.at && q.v > o.v)) one.set(id, q); }
  // 天皇在京都，掌权的人在镰仓、大坂、江户等地：京都另画一枚；没有画像的写“皇”字
  const em = tenno(T.y, db.map), kyo = em ? W.p.findIndex(p => nameAt(p.i, 1700).n === '京都') : -1; if (kyo >= 0 && !fogged(kyo) && ![...one.values()].some(q => q.n.startsWith(em.n + ' '))) { const court = Y.pol.find(p => p.n === '日本朝廷'); one.set('tenno', { i: CROWN, cap: kyo, ch: '皇', c: court?.c || '#b8862b', n: `${em.n} 在位`, p: hasAva(em.id) ? em.id : null, v: 60, at: 1 }); } return [...one.values()]; // 一个人只画一处：真在驻地的优先，其次地盘大的
}
function scene() {
  turn(); const a = own(), z = zone(), id = new Map(), st = [], of = new Int16Array(a.length).fill(-1); for (let i = 0; i < a.length; i++) { const k = a[i]; if (k < 0 || z && !z.has(i)) continue; let j = id.get(k); if (j == null) { id.set(k, j = st.length); const p = pol(k), r = p.tribe ? null : king(k); st.push({ n: title(k), c: p.c, tribe: p.tribe, r: r?.n && r.n !== p.n && !hasAva(r.id) ? r.n : '' }); } of[i] = j; }
  const S = stage(), cut = S?.cut || null; if (cut) for (const q of cut.subs) { let j = id.get(q.o); if (j == null) { id.set(q.o, j = st.length); const p = pol(q.o), r = p.tribe ? null : king(q.o); st.push({ n: title(q.o), c: p.c, tribe: p.tribe, r: r?.n && r.n !== p.n && !hasAva(r.id) ? r.n : '' }); } q.st = j; }
  const none = []; map.setScene({ cut, war: S ? { a: S.a.map(q => ({ p: q.p, back: q.back, c: dark(pol(q.k)?.c || '#334') })), p: S.p } : null, key: 'past/' + T.area, mem: W.p.map(p => !z || z.has(p.i) ? [p.i] : none), seat: W.p.map(p => p.i), name: i => nameAt(i, T.y), subs: [], bg: { of, st, a: 1.25 }, loud: true, any: true, wall: T.y >= 1474 && T.y < 1912 ? W.wall : null, dim: !!z });
  const G = new Set([...kins(), ...T.sel >= 0 ? [T.sel] : []]), g = G.size ? new Set() : null; if (g) a.forEach((k, i) => { if (G.has(k) && !fogged(i)) g.add(i); }); map.set({ own: () => -1, facs: kings(a), ghost: g?.size ? g : null, sel: null, selF: T.sel, edit: false }, { still: 1 }); modes?.sync(); aim();
}
const lens = k => landLens(k, T.y);
function cap() { line?.sync(T.y);
  const n = nodeOf(T.y), nd = near().filter(x => x.y === T.y), t = T.st != null && front() ? front().s[T.st][0] : (nd.find(x => x.id === T.node) || nd.find(x => x.k !== 'map'))?.n || n?.t || '';
  $('#h-cap', root).innerHTML = `<div class="yr"><b>${esc(yr(T.y))}</b><span>${esc(t)}</span></div><p>${T.ks.length ? lifeLine() : T.area === 'all' ? '全世界' : `正在看${T.st != null && front() ? front().n.replace(/战场$/, '') : AN[T.area]}`}</p>`; eraSync(); $('#h-cap .yr', root).insertAdjacentHTML('afterend', chip());
}

// —— 沉浸式跟随哪一国 ——
/* T.lead 是自己选的，没选就是 -1，各国的事都演；T.hold 是正在演的这一段所跟随的，哪怕它已经亡了 */
const has = (k, a = own()) => k != null && k >= 0 && a.includes(k);
const leadOf = () => has(T.lead) ? T.lead : -1;
const led = () => T.hold ?? leadOf();
/** 换锁定的国家和框，各处跟着变 */
function lockTo(ks) {
  /* 锁定、解锁时名单原样不动，等人自己挪地图、换年份或换地区才重新列 */ if (!pin || !pinned()) pin = vL.length && vat === spot() ? { n: vn, L: vL, at: vat, hand: map.hand } : null;
  T.ks = ks; relock(); T.rest = T.hold = null; if (im.el.classList.contains('ask')) im.nx = 1; else if (im.el.classList.contains('quiet') && !T.play) im.close(); scene(); cap(); tl(); side(); pop(); ctl(); book(true);
}
const setLead = k => { toast(k < 0 ? '已解除锁定，各国的事都会出现' : `已锁定${title(k)}`); lockTo(k < 0 ? [] : [k]); };
/** 点一下锁定，再点一下取消。这一年还没有、或者已经没有的，移到它在的那一年 */
function toggle(k) {
  const on = isL(k), ks = on ? T.ks.filter(q => !kinOf(q).includes(k)) : [...T.ks, k], n = title(k); if (!on && !kinOf(k).some(q => ownY(T.y).includes(q))) { halt(); const y = lifeAll(kinOf(k)).from; T.sel = -1; T.y = cy(y); T.st = null; toast(`已锁定${n}，移到它兴起的 ${yr(T.y)}`); }
  else toast(!ks.length ? '已解除锁定，各国的事都会出现' : on ? `不再锁定${n}` : `已锁定${n}，再点一下取消`); lockTo(ks);
}
/** 从锁定的国家兴起的那一年起重演；锁了几个就从最早的那个起 */
function fromStart() { halt(); T.sel = T.at = -1; goY(Math.min(...T.ks.map(k => life(k).from)), false, 0); play(); }
/** 题头里写锁定的国家从哪年到哪年、最多时有几个州；锁了几个就不写 */
const LF = new Map(), life = k => { const L = kinOf(k), q = L.join(); return LF.get(q) || LF.set(q, lifeAll(L)).get(q); }, lifeLine = () => { if (T.ks.length > 1) return '镜头跟着疆域走'; const f = life(T.ks[0]); return `${yr(f.from)}到${f.to > Y1 ? '今天' : yr(f.to)}，最多时有 ${f.max} 个州`; };
const namesK = () => T.ks.length > 2 ? `${title(T.ks[0])}等 ${T.ks.length} 国` : T.ks.map(title).join('、');
const chip = () => locked() ? `<div class="lkw">${lockChip(T.ks.length === 1 ? faceK(T.ks[0]) : '', namesK())}<button class="lead" data-a="from" title="从锁定的国家兴起的那一年开始重演">${icon('play')}从头重演</button></div>` : lockChip();
const choices = () => { const L = states().filter(([k]) => !pol(k).tribe || T.ks.includes(k)); return L.map(([k, n]) => ({ i: k, n: title(k), alt: [pol(k).n, king(k)?.n || ''], sub: kingT(k).replace(/<[^>]*>/g, ''), v: `${n} 州`, face: faceK(k) })); };
/** 演到“接下来看谁”时只选一国；平时可以选多个 */
function chooseLead() { if (im.el.classList.contains('ask')) return pickLead({ cur: led(), on: setLead, L: choices() }); /* 开着时名单和州数不变，只有锁了别的年代的国家、年份跟着变了才重列 */ let at = '', L = []; const list = () => { const s = [T.y, T.st].join(); if (s !== at) { at = s; L = choices(); } return L; }; pickLock({ list, more: () => others(list()), has: isL, any: locked, toggle, clear: () => setLead(-1) }); }
/** 这一年不在图上的国家，搜名字时才列出来 */
const others = L => { const on = new Set(L.map(x => x.i)), S = spans(); return Y.pol.filter(p => !p.tribe && S[p.i] && !on.has(p.i)).map(p => ({ i: p.i, n: p.n, sub: `${yr(S[p.i][0])}到${S[p.i][1] > Y1 ? '今天' : yr(S[p.i][1])}`, v: '', face: sealOf(p.i) })); };
const followBtn = k => !(k >= 0) ? '' : isL(k) ? `<button data-a="lock" data-lock="${k}">${icon('x')}取消锁定</button>` : `<button data-a="lock" data-lock="${k}">${icon('lock')}锁定${esc(title(k))}</button>`;
/** 重演时锁定的国家没了：改了国号、被取代、君主还在别处的接着看；别的就去掉，一个都不剩时看土地归了谁 */
function inherit() {
  if (mid() || !T.ks.length) return; const was = ownY(step(T.y, -1)), gone = T.ks.filter(k => !kinOf(k).some(q => has(q)) && was.includes(k)); if (!gone.length) return; let ks = T.ks.slice(); const say = [];
  for (const k of gone) { const [n, how] = heirK(k), go = n >= 0 && (['改号', '代立', '君主还在'].includes(how) || ks.length === 1); ks = ks.flatMap(q => q !== k ? [q] : go && !ks.includes(n) ? [n] : []); say.push(go ? `${pol(k).n}已经不在，接着看${title(n)}` : `${pol(k).n}已经不在，不再锁定`); }
  T.ks = ks; relock(); toast(say.at(-1)); cap(); side();
}
/** 某年的事和第 k 国有没有关系：它做的、别国对它做的、写到它或它的君主的，或者发生在它的地方 */
function hitter(k, y) {
  const now = ownY(y), was = ownY(step(y, -1)), n = pol(k).n, H = [...new Set([...heads(k, y), ...heads(k, step(y, -1))].filter(Boolean))], N = H.map(id => clean(P(id)?.n || '')).filter(x => x.length > 1), base1 = clean(n); let pl = null;
  return l => {
    const m = l.im || {}, t = m.t || ''; if (m.m) return m.m.from === k || m.m.to === k; if (m.fr) { const F = m.fr.F, i = m.fr.i ?? F.s.length - 1, s = F.s[i]; return frontAt(y, F, i).a.some(a => a.k === k) || says(n, s[0] + s[1]) || N.some(x => s[1].includes(x)); }
    if (H.includes(m.who) || m.ids?.some(id => H.includes(id))) return true; if (says(n, t) || N.some(x => t.includes(x))) return true; const st = P(m.who)?.st; if (st && (st === base1 || st === base1 + '国' || st + '国' === base1)) return true;
    pl ||= [...new Set(W.p.flatMap(p => now[p.i] === k || was[p.i] === k ? [rawAt(p.i, y).n] : []))].filter(x => x.length > 1); return pl.some(x => t.includes(x));
  };
}
/** 这一国没了，接着看谁：[国, 怎么没的, 拿走最后一块地的]。君主还在别的国号下的跟着君主，再看它近二十年的土地如今多半归了谁 */
function heirK(k) {
  const M = moves(T.y).filter(m => m.from === k && m.to >= 0).sort((a, b) => b.L.length - a.L.length), m = M.find(m => m.k === '改号') || M.find(m => m.k === '代立'), a = own(), z = M[0]?.to ?? -1; if (m && has(m.to)) return [m.to, m.k, m.to];
  const old = heads(k, step(T.y, -1)).filter(Boolean), kin = old.length ? [...new Set(a)].find(q => q >= 0 && q !== k && heads(q, T.y).some(id => old.includes(id))) : null; if (kin != null) return [kin, '君主还在', z];
  const pp = popOf(T.y), U = new Set(), c = new Map(); for (const d of [1, 5, 10, 20]) if (T.y - d > Y0) ownAt(step(T.y, -d)).forEach((o, i) => { if (o === k) U.add(i); }); for (const i of U) if (a[i] >= 0 && !pol(a[i]).tribe) c.set(a[i], (c.get(a[i]) || 0) + pp[i]); const n = [...c].sort((x, y) => y[1] - x[1])[0]?.[0] ?? z; return [n, n === z ? M[0]?.k || '' : '', z];
}
/** 演完一段：跟随的国家还在就接着跟；改了国号就跟新国号；没了就说清楚去向，再换一国 */
async function settle(K, alive) {
  if (mid() || has(K) || K < 0) { T.hold = null; return true; } const [n, how, z] = heirK(K), was = title(K), { from } = lifeOf(K), yrs = span(from, T.y); T.lead = n >= 0 ? n : null; if (n < 0 || how === '改号') { T.hold = null; cap(); return true; }
  const A = pol(K).n, B = title(n), soft = !!ANN.end[A] || T.y >= 1900, by = step(T.y, -1), last = z >= 0 && z !== n ? `${A}最后的地方归了${title(z)}` : `${A}到此为止`, text = `${how === '代立' ? `${B}取代了${A}` : how === '灭亡' && !soft ? `${A}被${B}灭掉` : how === '君主还在' ? `${last}，君主${king(n)?.n || ''}还在，国名已是${B}` : z === n ? `${A}的土地归了${B}` : `${last}，原来的土地大多已归${B}`}。${A}前后共 ${Math.max(1, yrs)} 年。接下来跟随${B}，也可以另选一国。`;
  const ok = await im.over({ was: pol(K).tribe ? null : lordOf(K, by), wf: K, to: pol(n).tribe ? null : king(n), tf: n, tag: how === '代立' ? '改朝换代' : soft ? '退出历史' : '国家灭亡', name: B, when: yr(T.y), text }, crew(alive)); if (ok) { T.hold = null; cap(); } return ok;
}
/** 这一年没有和它有关的事：翻一页日历 */
const calmYear = (K, L) => im.quiet({ title: `${title(K)}这一年没有大事`, small: '年份', big: T.y < 0 ? `前${-T.y}` : `${T.y}`, when: yr(T.y), text: (L = toShow(whole(T.y, true))).length ? `别处有 ${L.length} 件事，解除锁定就能看到。` : '各国都没有大的变化。' });
/** 停在某年，把和它有关的事演一遍 */
function perform(K) { T.hold = K; const L = toShow(lines(T.y, true)), h = K >= 0 ? hitter(K, T.y) : null, Q = h ? L.filter(h) : L; requestAnimationFrame(() => requestAnimationFrame(async () => { if (T.play || T.hold !== K) return; if (Q.length) { const g = T.gen; if (!await stageOn(Q, K)) return; } else if (has(K)) calmYear(K, L); if (!T.play && T.hold === K) { const y = T.y; await settle(K, () => T.y === y && !T.play); } })); }
/** 往后找到下一件和它有关的事 */
async function seekK() { const on = T.play; halt(); const K = led(), y0 = T.y, me = T.sk = (T.sk || 0) + 1; let y = y0, t = performance.now(); while ((y = next(y, 1)) != null) { const h = hitter(K, y); if (!has(K, ownAt(y)) || toShow(lines(y)).some(h)) break; if (performance.now() - t > 10) { await breath(); t = performance.now(); if (T.sk !== me || T.y !== y0 || T.play) return; } } if (y == null) { toast(`往后没有和${title(K)}有关的大事了`); return; } if (on && T.y !== step(y, -1)) goY(step(y, -1), true); if (on) return play(); goY(y, false, 0); perform(K); }

// —— 左栏 ——
/** 此刻在图上的各国：[序号, 州数] */
function states() { const c = new Map(); own().forEach((k, i) => { if (k >= 0 && !fogged(i)) c.set(k, (c.get(k) || 0) + 1); }); return [...c].sort((a, b) => (pol(a[0]).tribe ? 1 : 0) - (pol(b[0]).tribe ? 1 : 0) || b[1] - a[1]); }
const sealOf = k => seal(mark(k), pol(k).c), faceK = k => fseal(((d => d?.act?.id && hasAva(d.act.id) ? d.act.id : d?.sit.id)(duo(k))) || king(k)?.id, mark(k), pol(k).c), kingT = k => { if (pol(k).tribe) return '部族或城邦'; const d = duo(k); if (d?.act) return `${esc(d.sit.n)}${d.s}，${esc(d.act.n)}${d.w}`; const r = king(k); return r ? esc(r.n) : '君主未收录'; };
function side() {
  const el = $('#h-body', root); if (!el || held(el, side)) return; const top = el.scrollTop, act = document.activeElement?.id === 'h-era';
  const nd = near().filter(n => n.y === T.y && n.k !== 'map').sort((a, b) => (b.id === T.node) - (a.id === T.node));
  const area = `<h2 class="hd">聚焦地区</h2><div class="qk area"><button data-ar="auto" aria-pressed="${T.auto}" title="选了历史节点或点了其他地区，就自动移到那里">自动</button>${AREA.map(([k, n]) => `<button data-ar="${k}" aria-pressed="${!locked() && T.area === k}">${n}</button>`).join('')}</div><p class="mut">${T.ks.length ? '正在跟着锁定的国家看，点一个地区就会解除。' : T.auto ? '选历史节点，或点击地图上的其他地区，会自动换过去。' : '已经固定在这个地区，点“自动”可以恢复跟随。'}</p>`;
  el.innerHTML = `${seg('mode', [['free', '自由编排'], ['past', '回顾历史']], 'past', 'wide')}` + (`<button class="pickw" data-a="nodes"><span class="nm"><b>选择历史节点</b><small>${nodes().length} 个重要节点，按时间轴挑选</small></span>${icon('more')}</button>${era()}${fronts()}${nd.map(nodeCard).join('')}${area}<div id="h-list"></div>`);
  roll(true); vfill(el, top); if (act) $('#h-era', el)?.focus({ preventScroll: true }); foot();
}
/** 画面里看得见的州：中心在画面里的；放得很大时改为在画面上取点 */
function inView() {
  if (!map.scene || !map.k || !map.w) return []; const [L, R] = map.free(), r = map.w - R, b = map.h - map.pad[1], S = new Set(); for (const p of W.p) { const [x, y] = map.scr(p.i); if (x > L + 6 && x < r - 6 && y > 6 && y < b - 6) S.add(p.i); }
  if (S.size < 6) for (let i = 1; i < 12; i++) for (let j = 1; j < 9; j++) { const q = map.fine(L + (r - L) * i / 12, b * j / 9); if (q >= 0) S.add(q); } return [...S];
}
/** 画面里的国家：大半在画面里的在前；锁定了而不在画面里的，放在最上面 */
let vk = '', vL = [], vn = 0, vat = '', pin = null; const spot = () => [T.y, T.st, T.area].join(), pinned = () => pin.at === spot() && pin.hand === map.hand && (T.sel < 0 || pin.L.some(q => q[0] === T.sel)); function visible() {
  if (pin && pinned()) { const X = T.ks.filter(k => !pin.L.some(q => q[0] === k)); return { n: pin.n, L: X.length ? [...X.map(k => [k, states().find(q => q[0] === k)?.[1] || 0]), ...pin.L] : pin.L }; } pin = null;
  const a = own(), c = new Map(); for (const i of inView()) if (a[i] >= 0 && !fogged(i)) c.set(a[i], (c.get(a[i]) || 0) + 1); const L = states(), V = L.filter(([k]) => c.has(k)).sort((p, q) => (c.get(q[0]) * 2 >= q[1]) - (c.get(p[0]) * 2 >= p[1]) || (pol(p[0]).tribe ? 1 : 0) - (pol(q[0]).tribe ? 1 : 0) || q[1] - p[1]);
  return { n: V.length, L: [...kins().filter(k => !c.has(k) && (T.ks.includes(k) || has(k))).map(k => [k, L.find(q => q[0] === k)?.[1] || 0]), ...V] };
}
function roll(force) {
  const el = $('#h-list', root); if (!el || !force && held(el, roll)) return; const { n, L } = visible(), key = [LV, T.y, T.st, T.sel, L.join('/')].join(); if (!force && key === vk) return; vk = key; vL = L; vn = n; vat = spot();
  el.innerHTML = `<h2 class="hd">画面里的国家<small>${n} 个</small></h2><p class="mut">点国家看详情。点右边的锁，就只看它从兴起到结束的历史，可以锁多个。</p>${L.length ? vput('past', L, ([k, n]) => { const on = isL(k); return `<li class="${on ? 'lkon' : ''}${k === T.sel ? ' on' : ''}"><div class="lr"><button class="fr" data-k="${k}" aria-expanded="${k === T.sel}">${faceK(k)}<span class="nm"><b>${esc(title(k))}</b><small>${n ? kingT(k) : '这一年不在图上'}</small></span><em>${n} 州</em></button><button class="ib lkb" data-lock="${k}" aria-pressed="${on}" aria-label="${on ? '取消锁定' : '锁定'}${esc(title(k))}" title="${on ? '已锁定，点一下取消' : '只看它从兴起到结束的历史'}">${icon(on ? 'lock' : 'unlock')}</button></div>${k === T.sel ? card(k) : ''}</li>`; }, { tag: 'ul', cls: 'facs', est: 66 }) : ''}`;
  if (!force) vfill(el);
}
/** 镜头动了：名单隔一小会儿跟一次，停下来再对一次 */
let cam = '', ct = 0, cl = 0; function moved() { const v = [map.x | 0, map.y | 0, map.k.toFixed(3), map.w, map.h].join(); if (v === cam) return; cam = v; const t = performance.now(); clearTimeout(ct); if (t - cl > 260) { cl = t; roll(); } ct = setTimeout(() => { cl = performance.now(); roll(); }, 200); }
/** 左栏的年代轴：和自由编排同一个样子。32 幅地图等距排开，两幅之间按年份均分；箭头跳到前后的重要节点 */
const EU = 1000, eraV = y => { const A = W.years; let i = 0; while (i < A.length - 2 && A[i + 1] <= y) i++; return Math.round((i + Math.min(1, span(A[i], y) / span(A[i], A[i + 1]))) * EU); };
const eraY = v => { const A = W.years, k = Math.round(v / EU); if (Math.abs(v - k * EU) < 90) return A[k]; const i = Math.min(A.length - 2, Math.floor(v / EU)); return step(A[i], Math.round((v / EU - i) * span(A[i], A[i + 1]))); };
const eraN = d => { const L = near(); let r = null; for (const n of L) if (d < 0 ? n.y < T.y && (!r || n.y > r.y) : n.y > T.y && (!r || n.y < r.y)) r = n; return r; };
const eraT = () => near().find(x => x.y === T.y && x.k !== 'map')?.n || nodeOf(T.y)?.t || '';
function era() {
  const m = (W.years.length - 1) * EU, v = eraV(T.y), b = (d, t) => { const n = eraN(d); return `<button class="ib" data-a="${d < 0 ? 'era-' : 'era+'}" aria-label="${t}" title="${n ? esc(`${yr(n.y)} ${n.n}`) : t}"${n ? '' : ' disabled'}>${icon(d < 0 ? 'left' : 'right')}</button>`; };
  return `<section class="era"><div class="eh">${b(-1, '上一个重要节点')}<button class="ey" data-a="nodes" title="查看所有重要节点"><b>${esc(yr(T.y))}</b><span>${esc(eraT())}</span></button>${b(1, '下一个重要节点')}</div><input type="range" class="erar" id="h-era" min="0" max="${m}" step="1" value="${v}" aria-label="年份" aria-valuetext="${esc(yr(T.y))}" style="--v:${v / m * 100}%"><div class="et"><span>${esc(yr(Y0))}</span><span>${esc(yr(Y1))}</span></div></section>`;
}
/** 这一年的战局分几步，点日期就把地图换到那一天 */
/** 图例：眼下画了哪几样就列哪几样 */
const key = g => { if (!g) return ''; const L = []; if (g.z?.some(z => !z[5] && !'界片'.includes(z[0]))) L.push('<i class="k1"></i>战线'); if (g.z?.some(z => z[5] && !'界片'.includes(z[0]))) L.push('<i class="k2"></i>大致战线'); if (g.a?.some(a => !a[2])) L.push('<i class="k3"></i>进军'); if (g.a?.some(a => a[2])) L.push('<i class="k4"></i>撤退'); if (g.p?.some(p => p[3])) L.push('<i class="k5"></i>战场'); return L.length ? `<div class="lgd">${L.map(t => `<span>${t}</span>`).join('')}</div>` : ''; };
function fronts() { const F = front(); if (!F) return ''; const i = T.st ?? F.s.length - 1; return `<section class="fronts"><h2 class="hd">${esc(F.n)}<small>点日期看战线</small></h2>${wars().length > 1 ? `<div class="wsw">${wars().map(w => `<button data-fr="${esc(w.n)}" aria-pressed="${w === F}">${esc(w.n)}</button>`).join('')}</div>` : ''}<div class="qk">${F.s.map((s, j) => `<button data-st="${j}" aria-pressed="${j === i}">${esc(s[0])}</button>`).join('')}</div><p>${esc(F.s[i][1])}</p>${key(F.s[i][3])}</section>`; }
/** 年份变了，只改年代轴上的字和圆钮，不重画左栏 */
function eraSync() { const t = $('#h-era', root); if (!t) return; const v = eraV(T.y); if (document.activeElement !== t || !eraOn) t.value = v; t.style.setProperty('--v', v / t.max * 100 + '%'); t.setAttribute('aria-valuetext', yr(T.y)); const e = $('.ey', root); e.firstChild.textContent = yr(T.y); e.lastChild.textContent = eraT(); }
let eraOn = false;
const nodeCard = n => `<div class="nodec"><b>${esc(n.n)}</b><p>${esc(n.q)}</p>${n.k === 'war' ? `<button data-war="${n.w.id}">${icon('flag')}逐月推演这场战局</button>` : ''}</div>`;
/** 选中的国家 */
function card(k) { const d = duo(k), Q = d?.act ? [d.sit, d.act].filter(p => p.id) : [king(k)].filter(p => p?.id); return `<div class="fe"><div class="qk"><button data-a="seek">${icon('fit')}移到这里</button>${Q.map(r => `<button data-p="${esc(r.id)}">${icon('book')}${esc(r.n)}</button>`).join('')}${pol(k).tribe ? '' : `<button data-a="edit">${icon('pen')}从这里改写</button>`}</div></div>`; }
function foot() { $('#h-foot', root).innerHTML = `<button class="pri big" data-a="replay">${icon(T.play ? 'pause' : 'play')}${T.play ? '暂停重演' : '历史重演'}</button><button data-a="edit">${icon('pen')}调整布局</button>`; }

// —— 时间轴 ——
/** 上面是放大的刻度尺，细调用；下面一条是三千多年的全程，跳到很远的年份用 */
let rul = null; const range = () => [Y0, Y1];
function tl(ms = 0) {
  const n = span(Y0, Y1), v = span(Y0, T.y) / n; rul.set(T.y, T.st, drag == null ? ms : 0);
  trk.draw({ id: 'h', n, from: yr(Y0), to: yr(Y1), H: v, V: v, ms: drag == null ? ms : 0, min: Y0, max: Y1, now: T.y, text: yr(T.y) });
}
function zooms() { $('#h-zm', root).innerHTML = ZM.map(([t], i) => `<button data-zm="${i}" aria-pressed="${T.zm === i}">${t}</button>`).join(''); }
function timeline(el) {
  trk = new Track(el); const at = e => { const [a, b] = range(); return step(a, Math.round(trk.frac(e) * span(a, b))); };
  const tip = e => trk.tip(yr(at(e)), e); let x0 = 0, mv = false;
  el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); halt(); x0 = e.clientX; mv = false; drag = at(e); goY(drag, true); tip(e); }); el.addEventListener('pointermove', e => { if (drag != null) { if (Math.abs(e.clientX - x0) > 3) mv = true; if (mv) { drag = at(e); goY(drag, true); } } if (e.pointerType !== 'touch' || drag != null) tip(e); }); el.addEventListener('pointerleave', () => trk.untip());
  const up = e => { if (drag == null) return; const y = drag; drag = null; goY(y); if (e.pointerType === 'touch') trk.untip(); }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1, PageUp: -25, PageDown: 25 }[e.key]; if (!d) return; e.preventDefault(); halt(); goY(step(T.y, d)); });
}
const calmDown = debounce(() => { side(); book(); ctl(); store.set('past', { y: T.y, area: T.area, auto: T.auto, sp: T.sp, zm: T.zm }); }, 140);
/** 换到某一年；拖动途中只改地图和年份，停下来再写左右两栏 */
function goY(y, quick, st = null) { T.rest = T.hold = null; im?.close(); y = cy(y); T.y = y; T.st = front() ? st : null; if (raf) cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { raf = 0; scene(); cap(); tl(); }); if (quick) calmDown(); else { side(); book(); ctl(); pop(); calmDown(); } }
function setArea(k, auto = T.auto) { pin = null; const z = locked(); T.auto = auto; if (z) { T.ks = []; relock(); } if (k === T.area && !z) { side(); return; } T.area = k; paint(); if (z) map.look(map.box(null, map.focus() || undefined), 500); }
function paint() { T.rest = T.hold = null; im?.close(); scene(); cap(); tl(); side(); book(); ctl(); pop(); }
function pick(n) { halt(); if (locked() && !meets(n)) { T.ks = []; relock(); toast('这个节点不在锁定的范围里，已解除锁定'); } T.sel = -1; T.y = n.y; if (!locked() && (!seen(n) || T.auto && n.z[0] !== 'all' && !n.z.includes(T.area))) { T.area = n.z[0]; if (!T.auto) toast(`这个节点在${AN[T.area]}，已经移过去`); } T.st = front() ? 0 : null; paint(); }

// —— 沉浸式：这一年的事一件一件放 ——
/** 导演要问的事都从这里答：疆域按这一年，prev 则按上一年 */
function crew(alive, K = -1) {
  const y = T.y, now = own(), was = ownAt(step(y, -1)), pp = popOf(y), P0 = i => W.p[i], cells = (k, a = now) => { const L = []; for (let i = 0; i < a.length; i++) if (a[i] === k && !fogged(i)) L.push(i); return L; }, sort = L => L.slice().sort((a, b) => fogged(a) - fogged(b) || pp[b] - pp[a]);
  const cap = (k, prev) => { for (const a of prev ? [was, now] : [now, was]) { const L = cells(k, a); if (!L.length) continue; const c = capOf(k, y, a); return c >= 0 && !fogged(c) ? c : sort(L)[0]; } return -1; }, ruler = (k, prev) => k < 0 || pol(k).tribe ? null : lordOf(k, prev ? step(y, -1) : y), ch = k => mark(k);
  const near2 = (c, L, n) => { const d = (a, b) => Math.hypot(map.dx(P0(a).x, P0(b).x), P0(a).y - P0(b).y), out = []; for (const i of L.filter(i => i !== c && d(i, c) < 340).sort((a, b) => d(a, c) - d(b, c))) { if (out.length >= n) break; if (out.every(j => d(i, j) > 24)) out.push(i); } return out; };
  const MV = moves(y);
  /** 从文字里认出提到的国家与地方 */
  const find = (t, who) => { const S = new Map(); for (const a of [now, was]) a.forEach((k, i) => { if (k >= 0 && !fogged(i) && !S.has(k)) S.set(k, 0); }); const hits = []; for (const k of S.keys()) { let b = -1; const r = ruler(k), names = [...pol(k).n.split(/[·／]/).map(s => s.replace(/[（(].*?[）)]/g, '')), ...(r?.n?.length > 1 ? [r.n] : [])]; if (who && r?.id === who) b = 0; for (const n of names) { if (!n) continue; const j = n.length > 1 ? t.indexOf(n) : one(n, t); if (j >= 0 && (b < 0 || j < b)) b = j; } if (b >= 0) hits.push([b, k]); }
    // “灭楚”“伐吴”：句首的国是被打的一方，主角换成得地的那一方
    if (hits.length) { hits.sort((a, b) => a[0] - b[0]); const [j, k] = hits[0]; if (j > 0 && /[灭攻伐破征亡]/.test(t[j - 1])) { const w = MV.find(m => m.from === k && m.to >= 0); if (w) { for (let i = hits.length; i--;) if (hits[i][1] === w.to) hits.splice(i, 1); hits.unshift([-1, w.to]); } } } hits.sort((a, b) => a[0] - b[0]);
    const C = []; for (let i = 0; i < now.length; i++) { if (fogged(i)) continue; const n = rawAt(i, y).n; if (n.length < 2) continue; const j = t.indexOf(n); if (j >= 0) C.push([j, i]); } const L = C.sort((a, b) => a[0] - b[0]).map(c => c[1]).slice(0, 5); return { k: hits[0]?.[1] ?? (L.length ? now[L[0]] : -1), k2: hits[1]?.[1] ?? -1, cells: L }; };
  const H = { P, y, face: faceOf(P), at: i => map.scr(i), xy: (X, Q) => [map.sx(X), Q * map.k + map.y], mid: () => { const [L, R] = map.free(); return [L + (map.w - L - R) / 2, (map.h - map.pad[1]) * .42]; }, fog: fogged, sort, cap, king: ruler, col: k => pol(k).c, ch, own: k => cells(k), home: (k, n) => { const c = cap(k); return c < 0 ? [] : near2(c, cells(k), n); }, soft: k => !!ANN.end[pol(k).n], find };
  const fr = l => { if (l.im?.fr?.F) { const { F, i } = l.im.fr, g = frontAt(y, F, i); return { ...l, im: { fr: { F, s: { routes: g.a.map(a => ({ k: a.k, p: a.p, back: a.back })).filter(a => a.k >= 0), p: g.p } } } }; } return l; };
  im.own = k => cells(k); im.realm = () => T.ks.length ? realm() : []; return { ...H, cast: l => view(castPast(fr(l), H), K, H, l.im?.m), name: k => pol(k).n, sub: (k, o) => o.lord ? pol(k).n : '', unit: '这一年', when: l => yr(l.e.y), an: () => false, speed: [1.5, 1, .5, .24][T.sp], hold: () => !!document.querySelector('dialog[open], .fly.hold'), alive };
}
/** 放完返回真；中途停下则把没放的留着 */
async function stageOn(L, K) { const y = T.y, st = T.st, my = T.gen = (T.gen || 0) + 1, one = !T.play, ok = () => my === T.gen && T.y === y && T.st === st && (one || T.play) && !root.closest('[hidden]'); const rest = await im.run(L, crew(ok, K)); if (my !== T.gen || T.y !== y || T.st !== st) return false; T.rest = rest?.length && immersed() ? { y, st, L: rest } : null; return ok(); }
const toShow = L => L.filter(l => T.all || l.x.w > 1);

// —— 历史重演 ——
function halt() { clearTimeout(timer); if (!T.play) return; T.play = false; ctl(); foot(); side(); }
function play() { if (T.play) return halt(); if (T.y >= Y1) return toast('已经到 2026 年了，把时间轴往前拖再重演'); T.play = true; if (!folded) { folded = true; modes.fold(); } pop(); book(true); ctl(); side(); const R = T.rest; T.rest = null; if (R && immersed() && R.y === T.y && R.st === T.st) { reel(R.L, led()); return; } timer = setTimeout(tick, 260); }
/** 重演途中的一段：演完、交代完，再往下走 */
async function reel(Q, K) { const y = T.y; T.hold = K; if (Q.length && !await stageOn(Q, K)) return; if (!await settle(K, () => T.play && T.y === y && !root.closest('[hidden]')) || !T.play) return; if (y >= Y1) { T.play = false; ctl(); side(); } else timer = setTimeout(tick, 60); }
function tick() {
  if (!T.play) return; if (root.closest('[hidden]') || document.hidden) { timer = setTimeout(tick, 600); return; } if (T.hold != null && !mid() && !has(T.hold)) T.hold = null; inherit(); if (locked() && !mid() && next(T.y, 1) == null) { halt(); toast('锁定的范围，往后没有记下大事了'); return; } const K = immersed() ? led() : -1; T.hold = K >= 0 ? K : null; const go = !!mid(), y = go ? T.y : next(T.y, 1) ?? Y1, gap = span(T.y, y); T.y = y; T.st = go ? T.st + 1 : front() ? 0 : null; const L = lines(y, true), top = Math.max(0, ...L.map(l => l.x.w)), n = L.filter(l => T.all || l.x.w > 1).length, k = SP[T.sp][1];
  const ms = k * (Math.min(900, 240 + gap * 26) + (top >= 4 ? 1500 : top >= 3 ? 700 : 0) + Math.min(1200, n * 160)); trk.untip(); scene(); cap(); tl(Math.min(ms, 700)); if (!T.lt || performance.now() - T.lt > 420) { T.lt = performance.now(); side(); }
  const el = $('#h-log', root); if (sf?.sel.length) book(); else { if (L.length) $('.none1', el)?.remove(); put(el, L, OPT({ play: 1, fast: T.sp > 1 })); bk = [T.area, T.y, T.st, LV].join(); } 
  if (immersed()) { const Q = K >= 0 ? toShow(L).filter(hitter(K, y)) : toShow(L); if (Q.length || K >= 0 && !mid() && !has(K)) { T.idle = 0; reel(Q, K); return; } if (K >= 0 && !mid()) { calmYear(K, toShow(L)); follow(true); T.idle = (T.idle || 0) + 1; } }
  if (y >= Y1) { T.play = false; ctl(); side(); store.set('past', { y: T.y, area: T.area, auto: T.auto, sp: T.sp, zm: T.zm }); return; } timer = setTimeout(tick, K >= 0 ? Math.min(ms, k * (T.idle > 6 ? 130 : 260)) : ms);
}
function ctl() {
  const c = $('#h-ctl', root), sp = `<button class="spd" data-a="speed" aria-label="速度：${SP[T.sp][0]}"><span class="wd">速度</span>${SP[T.sp][0]}</button>`, pb = t => `<button class="pri big" data-a="replay">${T.play ? icon('pause') + '暂停' : icon('play') + t}</button>`;
  c.innerHTML = `${pb('历史重演')}<button data-a="edit">${icon('pen')}调整布局再推演</button><button data-a="pv" aria-label="上一处变化" title="上一处变化">${icon('left')}</button><button data-a="nx" aria-label="下一处变化" title="下一处变化">${icon('right')}</button>${sp}${imButton()}`;
  root.style.setProperty('--dock', $('#h-dock', root).offsetHeight + 'px');
}

// —— 点选 ——
function tap(i) {
  if (fogged(i)) { const n = nameAt(i, T.y).n; if (!T.auto) return toast(`${n}不在正在看的地区。在“聚焦地区”里选“自动”，再点这里就会移过去`); const a = AREA.find(([k]) => k !== 'all' && k !== 'old' && zoneOf(k)?.has(i)) || /* 西伯利亚等地不在哪个小地区里：换到能看见它的大范围 */ AREA.find(([k]) => k === 'old' && zoneOf(k)?.has(i)) || ['all']; setArea(a[0]); return; }
  const k = own()[i];
  T.at = T.at === i ? -1 : i; T.sel = T.at < 0 ? -1 : k; scene(); side(); pop(); vshow('past', vL.findIndex(([q]) => q === T.sel)); $('.facs .on', root)?.scrollIntoView({ block: 'nearest' });
}
function pop() {
  const el = $('#h-pop', root), i = T.at ?? -1; if (i < 0 || T.play || fogged(i)) { el.hidden = true; return; } const a = nameAt(i, T.y), k = own()[i], s = since(i, T.y), o = Y.at[i], nx = o.y.findIndex(y => y > T.y); el.hidden = false;
  el.innerHTML = `<button class="ib shut" data-a="shut" aria-label="关闭">${icon('x')}</button><h4>${esc(a.n)}<span>${k >= 0 ? `${sealOf(k)}${esc(pol(k).n)}　${kingT(k)}` : '当时没有政权控制'}</span></h4>${mid() && k !== ownOf(i, T.y) ? '<p>战事正在进行，归属随战线变动。</p>' : `<p>${s.first ? '从有记录以来' : `从${s.q ? '大约' : ''}${yr(s.y)}起`}${k >= 0 ? `属于${esc(pol(k).n)}` : '没有政权控制'}${nx > 0 ? `，到${o.q[nx] ? '大约' : ''}${yr(o.y[nx])}${o.k[nx] >= 0 ? `归${esc(pol(o.k[nx]).n)}` : '无人控制'}` : '，直到今天'}。</p>`}`;
  { const b = followBtn(k); if (b) el.insertAdjacentHTML('beforeend', `<div class="acts">${b}</div>`); }
}
function hover(i, j, e, at) { if (j < 0) return ''; const n = nameAt(j, T.y).n; if (fogged(j)) return `<b>${esc(n)}</b><span>${T.auto ? '点一下，换到这个地区' : '不在正在看的地区'}</span>`; const k = at ?? own()[j]; return `<b>${esc(n)}</b><span>${k >= 0 ? `${esc(pol(k).n)}，${kingT(k)}` : '没有政权控制'}</span>`; }

// —— 搬进自由编排 ——
/** 眼下这一刻：年份、战局走到哪一步、所看的地区 */
const here = () => { const F = front(); return { y: T.y, a: T.area, ...(F && T.st != null ? { w: F.n, s: T.st } : {}) }; };
/** 把这一刻的世界搬过去；lord 是 [国家, 接手的人]，wait 是要先放在“待放置”里的人，sel 是选中的国家 */
function edit(o = {}) { halt(); if (T.y >= Y1) toast('今年往后没有史实可以参照，各国都会自由行动'); hooks.sync(here(), { sel: T.sel, lead: led(), ...o }); }
function tabs() { $('#h-tabs', root).innerHTML = [['log', '大事记'], ['set', '节点和各国']].map(([k, n]) => `<button data-tab="${k}" aria-pressed="${T.tab === k}">${n}</button>`).join(''); root.dataset.tab = T.tab; }

async function act(a, b) {
  switch (a) {
    case 'sfnext': { const l = SF.M?.find(l => big(l) && !past1(l)); if (l) reach(l); break; }
    case 'nodes': line = pickNode(nodes(), T.y, (n, c) => { T.node = n.id; if (c && T.auto && !locked() && n.z[0] === 'all') T.area = HOME[c]; pick(n); }, (y, end) => { if (!end && !sheetWidth()) return; halt(); goY(y, !end); }); break;
    case 'replay': play(); break; case 'edit': edit(); break;
    case 'speed': T.sp = (T.sp + 1) % SP.length; ctl(); calmDown(); break; case 'lead': chooseLead(); break; case 'lock': toggle(+b.dataset.lock); break; case 'from': fromStart(); break; case 'unlock': setLead(-1); break; case 'im': setImmersed(!immersed()); T.rest = T.hold = null; ctl(); cap(); side(); if (!immersed()) { map.look(map.box(null, map.focus() || undefined), 600); if (T.play) { clearTimeout(timer); timer = setTimeout(tick, 400); } } break; 
    case 'era-': case 'era+': { const n = eraN(a === 'era-' ? -1 : 1); if (n) { halt(); goY(n.y, false, 0); } break; } case 'pv': case 'nx': { halt(); const K = led(), go = a === 'nx' && immersed(); const F = front(), d = a === 'nx' ? 1 : -1; if (F) { const j = (T.st ?? F.s.length - 1) + d; if (j >= 0 && j < F.s.length) { goY(T.y, false, j); if (go && K >= 0) perform(K); break; } } const y = next(T.y, a === 'nx' ? 1 : -1); if (y != null) { goY(y, false, d > 0 ? 0 : null); if (go) perform(K); } break; } case 'shut': T.at = T.sel = -1; pop(); scene(); side(); break;
    case 'seek': pin = null; { const L = []; own().forEach((k, i) => { if (k === T.sel && !fogged(i)) L.push(i); }); map.go(L, 500); break; }
  }
}
export function mountPast(el, h = {}) {
  root = el; hooks = h; const s = store.get('past', null); if (s && AN[s.area]) Object.assign(T, { y: cy(s.y), area: s.area, auto: s.auto !== false, sp: SP[s.sp] ? s.sp : 1, zm: ZM[s.zm] ? s.zm : 1 }); el.dataset.phase = 'run';
  el.innerHTML = `<aside class="side col" id="h-side" aria-label="历史节点与各国"><div class="sb" id="h-body"></div><div class="sf" id="h-foot"></div></aside><div class="stage"><div class="map" id="h-map"></div><div class="cap" id="h-cap"></div><div class="rail"><div class="zoom"><button data-z="1.35" aria-label="放大">${icon('plus')}</button><button data-z=".74" aria-label="缩小"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg></button><button data-z="0" aria-label="回到全图">${icon('fit')}</button></div><div class="modes" id="h-modes"></div></div><div class="pop" id="h-pop" hidden></div><div class="dock" id="h-dock"><div class="ruler" id="h-ru" role="slider" tabindex="0" aria-label="细调年份"></div><div class="tlw"><div class="tline" id="h-tl" role="slider" tabindex="0" aria-label="全程年份"></div><div class="zms" id="h-zm" role="group" aria-label="刻度"></div></div><div class="row" id="h-ctl"></div></div><div class="flyh"></div></div><nav class="tabs" id="h-tabs" aria-label="回顾历史"></nav><section class="book" id="h-book" aria-label="大事记"><div class="lt">${seg('all', [['', '大事'], ['1', '全部']], T.all ? '1' : '')}<button data-a="copylog">复制</button></div><div class="log yy" id="h-log" tabindex="0"></div></section>`;
  const wide = matchMedia('(min-width:1100px), (min-width:900px) and (orientation:landscape)'); setHost(() => wide.matches && el.offsetParent ? $('.flyh', el) : null);
  map = new MapView($('#h-map', el), { tap, hover, miss: i => { /* 别的地区也算点中：换过去 */ if (i >= 0 && fogged(i)) tap(i); } }); map.block = () => veiled(root, $('#h-map', root)); map.gut = () => gutters(root); map.head = () => $('#h-cap', root); map.lead = () => immersed() ? led() : -1; map.leads = () => T.ks; map.inset = sheetWidth; map.focus = () => { if (T.ks.length) { const C = realm(); if (C.length) return C; } const z = zone(); return z ? [...z] : null; }; const dock = () => { map.pad = [0, $('#h-dock', el).offsetHeight + 14]; }; im = new Im(el, map, { resume: () => { if (!T.play) play(); }, seek: seekK, pick: chooseLead }); { const f = map.after; map.after = n => { f?.(n); moved(); }; } modes = modeCtl($('#h-modes', el), map, { has: k => k === 'pop', lens: k => lens(k) }); timeline($('#h-tl', el)); rul = new Ruler($('#h-ru', el), { nodes: near, stages: y => front(y)?.s || null, set: (y, st, end) => goY(y, !end, st), pick, halt }); rul.zoom(T.zm); zooms();
  el.addEventListener('click', async e => {
    const b = e.target.closest('button'), h3 = e.target.closest('#h-log h3'); if (h3) { const y = +h3.parentNode.dataset.y, l = SF.on && SF.M?.find(l => l.at === y); if (l) reach({ ...l, im: { ...l.im, fr: null } }); else { halt(); goY(y); } return; } if (!b) return; const d = b.dataset, sg = b.closest('.seg')?.dataset.seg;
    if (sg === 'mode') { if (d.v === 'free') { halt(); hooks.free(); } return; } if (sg === 'all') { if (SF.on) { SF.all = !!d.v; segs(); book(true); return; } T.all = !!d.v; for (const q of b.parentNode.children) q.setAttribute('aria-pressed', q === b); $('#h-log', root).classList.toggle('all', T.all); return; }
    if (d.zm != null) { T.zm = +d.zm; rul.zoom(T.zm); zooms(); calmDown(); return; } if (d.z != null) { +d.z ? (map.hand = performance.now(), map.zoom(+d.z)) : (map.hand = 0, pin = null, map.look(map.box(null, map.focus() || undefined))); return; } if (d.fr) { halt(); T.war = d.fr; goY(T.y, false, 0); return; } if (d.st != null) { halt(); goY(T.y, false, +d.st); return; } if (d.ar) { d.ar === 'auto' ? (T.auto = !T.auto, side()) : setArea(d.ar, false); return; } if (d.tab) { T.tab = d.tab; tabs(); return; } if (d.war) { halt(); hooks.war(d.war); return; } if (d.p) { openDossier(d.p); return; }
    if (d.lock != null && !d.a) { /* 点锁以后，这一行留在手底下 */ const at = () => $(`#h-list [data-lock="${d.lock}"]`, root)?.getBoundingClientRect().top, y0 = b.getBoundingClientRect().top; toggle(+d.lock); const B = $('#h-body', root), fix = () => { const y1 = at(); if (y1 != null && Math.abs(y1 - y0) > .5) B.scrollTop += y1 - y0; }; window.I18N?.now(B); fix(); requestAnimationFrame(() => { fix(); requestAnimationFrame(fix); }); return; } if (d.k != null) { const k = +d.k; T.sel = T.sel === k ? -1 : k; T.at = -1; scene(); side(); pop(); return; } if (d.f != null) { const k = +d.f, L = []; own().forEach((o, i) => { if (o === k && !fogged(i)) L.push(i); }); if (L.length) { T.sel = k; scene(); side(); map.go(L, 500); } else toast(`${pol(k).n}此时不在图上`); return; }
    if (d.a === 'copylog') { const t = textOf($('#h-log', root)); toast(await copy(t) ? '大事记已复制' : '没能复制，请手动选取'); return; } if (d.a) act(d.a, b);
  });
  el.addEventListener('input', e => { if (e.target.id !== 'h-era') return; eraOn = true; halt(); goY(eraY(+e.target.value), true); }); el.addEventListener('change', e => { if (e.target.id !== 'h-era') return; eraOn = false; goY(T.y); });
  el.addEventListener('keydown', e => { const d = e.target.id === 'h-era' && { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 }[e.key]; if (d) { e.preventDefault(); halt(); goY(step(T.y, d)); } });
  sf = new Sift({ find: options, set: L => { sift(L.slice()); }, warm: () => every() }); $('#h-book .lt', el).after(sf.el);
  tabs(); ctl(); dock(); new ResizeObserver(dock).observe($('#h-dock', el)); paint();
}
/** 从别处打开：o {y 年, node 节点号, area, lord 让谁当家, reign 是否替换该节点的君主} */
export function openPast(o = {}) { const back = locked() && (o.reign || o.lord || o.y != null); if (back) { T.ks = []; relock(); } if (folded) { folded = false; modes?.fold(false); }
  if (o.reign) { const n = nodes().find(x => x.id === 'r:' + o.reign); if (!n) return; T.auto = true; pick(n); if (o.lord && P(o.lord)) { const k = states().find(([q]) => king(q)?.id === n.r.who)?.[0] ?? states().find(([q]) => pol(q).n.includes(n.r.st) || n.r.st.includes(pol(q).n))?.[0]; edit(k != null ? { lord: [k, o.lord] } : { wait: o.lord }); } return; }
  if (o.lord) { const p = P(o.lord); if (!p) return; if (!p.fic && !p.own && p.r?.[0] >= Y0) { T.y = cy(p.r[0]); T.area = REG[p.reg]?.split(' ')[0] || T.area; T.st = null; const k = states().find(([q]) => king(q)?.id === p.id)?.[0]; T.sel = k ?? -1; T.at = -1; paint(); if (k != null) return; } edit({ wait: p.id }); toast(`把${p.n}从“待放置”拖到地图上，或者给一个国家换君主`); return; }
  if (o.y != null) { if (o.area || o.a) T.area = o.area || o.a; T.y = cy(o.y); T.war = o.w || T.war; T.st = front() && o.s != null ? o.s : null; paint(); }
  if (back && !locked()) map.look(map.box(null, map.focus() || undefined), 0);
}
export const pausePast = () => { if (root) halt(); }, resizePast = () => { if (root) { map.size?.(); ctl(); } };
export const refreshPast = () => { if (root) side(); };
