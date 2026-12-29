// 把历史上某一刻的世界搬进自由编排：各国的疆域、君主、班底原样放上棋盘；并备好往后逐年的史实，供没有被改动的国家照着走
import { W, nodeOf } from './world.js';
import { Y, ANN, step, span, ownAt, moves, tell, rulerOf, capOf, frontAt } from './years.js';
import { zoneOf } from './theatre.js';
import { popOf } from './land.js';
import { db } from './data.js';
import { patchPeople } from './pool.js';
import { defTeam } from './layout.js';

const pol = k => Y.pol[k], heavy = w => w >= 14 ? 5 : w >= 7 ? 4 : w >= 3.2 ? 3 : w >= 1.2 ? 2 : 1;
/** 资料库没有收录的君主：能力取中等，不会老死，由史表决定何时换人 */
let fresh = []; const stand = (k, y, n) => {
  const id = `k:${pol(k).n}:${n || ''}`; if (!db.map.has(id)) { const p = { id, n: n || `${pol(k).n}君主`, st: pol(k).n, y: [step(y, -35), step(y, 25)], r: [y, step(y, 25)], abi: [50, 58, 58, 58, 56, 56, 45, 50], per: [50, 55, 50, 50], tr: [], role: '君', end: '病', reg: '', fake: true, tmp: n ? 1 : 2, fame: 0, k: [] }; db.map.set(id, p); fresh.push(p); } return id;
};
const flush = () => { if (fresh.length) patchPeople(fresh); fresh = []; };
/** 某国某年由谁当政：库中人物；史书留名而库中没有的；都没有则留空名 */
const chief = (k, y) => { const r = rulerOf(k, y, db.map); return r?.id && db.map.has(r.id) ? r.id : stand(k, y, y < 1950 ? r?.n : ''); };
/** 那一刻各州归谁：有战局的年份可以停在某一天 */
const ownBy = h => { const F = h.w && ANN.fr[h.y]?.find(q => q.n === h.w); return F && h.s != null ? frontAt(h.y, F, Math.min(h.s, F.s.length - 1)).own : ownAt(h.y); };
/** 备好那一年的底图；h = {y 年, w 战局, s 走到第几步, a 地区} */
export function prepare(h) {
  const own = ownBy(h), real = (W.syn = null, nodeOf(h.y)), ix = new Map(), st = []; const of = Int16Array.from(own, k => { if (k < 0) return -1; let j = ix.get(k); if (j == null) { ix.set(k, j = st.length); const p = pol(k), old = real?.st.find(s => s.n === p.n), r = p.tribe ? null : rulerOf(k, h.y, db.map); st.push({ ...old, n: p.n, c: p.c, tribe: p.tribe ? 1 : 0, cap: p.tribe ? -1 : capOf(k, h.y, own), king: r?.n || '', kid: r?.id && db.map.has(r.id) ? r.id : null }); } return j; });
  W.syn = { y: h.y, t: real?.t || '', d: real?.d || '', st, own: of }; const z = zoneOf(h.a), by = new Map(), pop = popOf(h.y), used = new Set(), facs = []; own.forEach((k, i) => { if (k >= 0 && !pol(k).tribe && (!z || z.has(i))) { const L = by.get(k); if (L) L.push(i); else by.set(k, [i]); } });
  const size = L => L.reduce((s, i) => s + pop[i], 0); for (const [k, L] of [...by].sort((a, b) => size(b[1]) - size(a[1]))) { let id = chief(k, h.y); if (used.has(id)) id = stand(k, h.y, db.map.get(id).n); used.add(id); const c = capOf(k, h.y, own), at = L.includes(c) ? c : L.reduce((a, b) => pop[b] > pop[a] ? b : a); facs.push({ id, at, ex: L.filter(i => i !== at), age: 0, tm: [], k, nation: pol(k).n, color: pol(k).c }); }
  for (const f of facs) if (!db.map.get(f.id).fake) { f.tm = defTeam(f.id, used, h.y); f.tm.forEach(t => used.add(t)); } flush(); return { ...h, base: facs.map(f => ({ ...f, ex: f.ex.slice(), tm: f.tm.slice() })) };
}
export const facsOf = S => S.base.map(f => ({ ...f, ex: f.ex.slice(), tm: f.tm.slice() }));
const land = f => [f.at, ...f.ex].sort((a, b) => a - b).join();
/** 这一方和史实有哪些不同：君 换了君主，地 疆域有增减，都 迁了都，班 班底有变，盟 编入了阵营；与史实一致则为空 */
export function diff(H, f) { const b = H.base.find(q => q.k === f.k); if (f.k == null || !b) return '新'; return (f.id !== b.id ? '君' : '') + (land(f) !== land(b) ? '地' : f.at !== b.at ? '都' : '') + (f.id === b.id && f.tm.slice().sort().join() !== b.tm.slice().sort().join() ? '班' : '') + (f.camp != null ? '盟' : '') + (f.age ? '龄' : ''); }
/** 被移出棋盘的国家 */
export const removed = (H, facs) => H.base.filter(b => !facs.some(f => f.k === b.k));

const memo = {};
/** 往后 n 年的史表：{it:[{t 第几年, m 月, a 失地者, b 得地者, L 州, x 说法, w 分量, whole 整国易主, kin 只是改国号, born, wild 部族名, c 新国的样子, p 库中君主, v 无名君主, tm 班底}], rule:[[t, 国, 君主]]} */
export function script(H, n) {
  const key = [H.y, H.w, H.s, H.a, n].join('/'); if (memo.key === key) return memo.v; const z = zoneOf(H.a), it = [], rule = [], own = ownBy(H), inz = L => z ? L.filter(i => z.has(i)) : L, pols = new Map(H.base.map(f => [f.k, f.id]));
  const add = (y, t, M, m0) => { const Q = M.map(m => [m, inz(m.L)]).filter(q => q[1].length).map(([m, L]) => ({ m, L, whole: !!m.dead && (m.k === '改号' || m.k === '代立'), /* 只是换了国号、当年又没有失地的，先改名再得地：新国号仍由原来的君主带着 */ pre: !!m.dead && m.k === '改号' && !M.some(o => o !== m && o.from === m.from) })).map((q, _, A) => q.whole && A.some(o => o !== q && o.whole && o.m.from === q.m.from && ((o.m.k === '改号') - (q.m.k === '改号') || o.L.length - q.L.length || o.m.to - q.m.to) > 0) ? { ...q, whole: false, pre: false } : q).sort((a, b) => b.pre - a.pre || a.whole - b.whole || b.m.w - a.m.w); Q.forEach(({ m, L, whole }, j) => {
    const T = m.to >= 0 ? pol(m.to) : null, o = { t, m: Math.min(12, m0 + Math.floor(j * (13 - m0) / Q.length)), a: m.from, b: m.to, L, w: Math.min(4, heavy(m.w)), x: tell(m).filter(x => x).map(x => typeof x === 'string' ? x : { k: x.k === m.to ? 'b' : 'a', n: pol(x.k).n }) }; if (!T || T.tribe) o.wild = T?.n || '当地部众'; else { if (whole) { o.whole = 1; if (m.k === '改号') o.kin = 1; } if (m.born) o.born = 1; const p = rulerOf(m.to, y, db.map)?.id; o.c = { n: T.n, c: T.c, at: capOf(m.to, y) }; if (p && db.map.has(p)) { o.p = p; o.tm = defTeam(p, new Set(), y); } o.v = stand(m.to, y, ''); if (!pols.has(m.to)) pols.set(m.to, o.p || o.v); } it.push(o); }); it.sort((a, b) => a.t - b.t || a.m - b.m); };
  const now = ownAt(H.y), g = new Map(); now.forEach((k, i) => { if (k !== own[i]) { const q = own[i] * 4096 + k, L = g.get(q); if (L) L.L.push(i); else g.set(q, { y: H.y, from: own[i], to: k, L: [i], w: 1, k: '夺取', dead: false, born: !own.includes(k) }); } }); // 停在年中的，补上到年底为止的变化
  if (g.size) { const F = ANN.fr[H.y].find(q => q.n === H.w), d = F?.s[H.s]?.[4]; add(H.y, 1, [...g.values()].map(m => ({ ...m, w: m.L.length })), Math.min(12, (d > 12 ? Math.floor(d / 100) : 1) + 1)); }
  for (let t = 2, y = step(H.y, 1); t <= n + 1 && y <= 2026; t++, y = step(y, 1)) {
    add(y, t, moves(y), 2); const liv = new Set(ownAt(y)), pre = new Set(ownAt(step(y, -1))); for (const [k, was] of pols) { if (pre.has(k) && !liv.has(k)) continue; /* 当年亡国的，不再写换君主 */ const r = rulerOf(k, y, db.map), q = db.map.get(was), id = r?.id && db.map.has(r.id) ? r.id : r?.n && y < 1950 ? stand(k, y, r.n) : q && !q.fake && y > q.y[1] ? stand(k, y, '') : was; if (id !== was) { pols.set(k, id); rule.push([t, k, id]); } }
  }
  flush(); memo.key = key; return memo.v = { it, rule };
}
/** 推演多少年：没有另选时推一百年，但不越过 2026 年太多 */
export const spanOf = H => Math.max(20, Math.min(100, span(H.y, 2026)));
