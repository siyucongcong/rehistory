// 推演用图：旧剧本沿用各自的分图（每州对应世界图上若干细州）；自由布子与世界大战直接用全球细州
import { W, nameAt } from './world.js'; import { arcDeg } from './proj.js'; import { popOf, geoOf, roadAt, roadsNew, landOn } from './land.js';
let G = null; const cache = {};
export const ERA_IDX = y => y < 600 ? 0 : y < 1300 ? 1 : y < 1840 ? 2 : 3;
/** 载入 graphs.json（已解析之对象） */
export const setGraphs = o => { G = o; roads.clear(); wland = null; for (const k in cache) delete cache[k]; };
export const graphKeys = () => Object.keys(G || {});
/** 旧剧本之图：nodes[k].m 为所辖细州，seat 为治所所在细州 */
export function graph(key) {
  if (cache[key]) return cache[key]; const g = G[key]; if (!g) return null;
  const nodes = g.nodes.map(([id, n, t, pop, fort, horse, trade, leg, sites, core, x, y, lon, lat, m, seat], i) => ({ i, id, n, t, pop, fort, horse, trade, leg, sites, core: !!core, x, y, lon, lat, m, seat })), E = g.edges.map(([a, b, t, hard, d, sites]) => ({ a, b, t, hard, d, sites }));
  return cache[key] = { key, n: g.n, full: g.full, span: g.span, seats: g.seats, names: g.names, nodes, by: Object.fromEntries(nodes.map(q => [q.id, q.i])), adj: g.adj.map((l, a) => l.map(k => { const e = E[k], o = { to: e.a === a ? e.b : e.a, t: e.t, hard: e.hard, d: e.d }; if (e.sites) o.sites = e.sites; return o; })) };
}
const span = y => Math.max(-1250, Math.min(2026, Math.round(y / 10) * 10)), roads = new Map(), road = (k, f) => { let v = roads.get(k); if (!v) { if (roads.size > 60) roads.clear(); roads.set(k, v = f()); } return v; };
/** 没有大路可走的雨林和寒林：人烟越稀，行军越难 */
const roughAt = y => road('x' + (y = span(y)), () => { const g = geoOf(y), P = popOf(y); return Float32Array.from(W.p, (p, i) => '草漠'.includes(p.t) ? 0 : Math.max(.25 * g.mia[i], g.cold[i] >= 3 ? .5 : 0) * Math.max(0, Math.min(1, (4 - P[i] * 1e4 / (p.area * 12388)) / 3.5))); });
const bare = (i, j, e, y) => { if (e.t !== '平') return e.hard; const r = roughAt(y); return Math.max(e.hard, (r[i] + r[j]) / 2); };
/** 分图某年的道路：两节点之间若有细州相通，取其中最好走的一条，类别、难度与关隘名都依当年 */
function adjFor(g, y) {
  const of = g.of ||= (() => { const m = new Map(); g.nodes.forEach(q => q.m.forEach(c => m.set(c, q.i))); return m; })();
  return g.adj.map((l, a) => l.map(e => { let b = null, s = 0, n = 0; for (const c of g.nodes[a].m) for (const z of W.adj[c]) if (of.get(z.to) === e.to) { const r = roadAt(c, z.to, y) || { t: z.e.t, hard: bare(c, z.to, z.e, y), n: '' }; s += r.hard; n++; if (!b || r.hard < b.hard) b = r; } if (!b) return e.hard < .15 && e.t === '平' ? { ...e, hard: .15 } : e; return { ...e, t: b.t, hard: Math.min(.95, .75 * b.hard + .25 * s / n), ...(b.n ? { pass: b.n } : {}) }; }));
}
/** 一个节点辖有好几个细州：治所取占地最多那一国的首都（须在其中，取七十年以内最近的历史节点），没有则用平常的治所；历史节点之间的迁都另有专表订正 */
function seatsAt(g, y) {
  let b = null; for (const n of W.nodes) if (!b || Math.abs(n.y - y) < Math.abs(b.y - y)) b = n; const near = b && Math.abs(b.y - y) <= 70, all = new Map(); if (near) b.own.forEach(o => { if (o >= 0) all.set(o, (all.get(o) || 0) + 1); });
  const S = g.nodes.map(q => { if (!near || q.m.length < 2) return q.seat; const c = new Map(); for (const m of q.m) if (b.own[m] >= 0) c.set(b.own[m], (c.get(b.own[m]) || 0) + 1); let k = -1; for (const [o, n] of c) if (k < 0 || n > c.get(k) || (n === c.get(k) && all.get(o) > all.get(k))) k = o; const cap = o => o >= 0 && q.m.includes(b.st[o].cap) ? b.st[o].cap : -1; return cap(k) >= 0 ? cap(k) : q.seat; });
  return S;
}
/** 专表订正：某节点在某几年里另以何处为治所 */
const seatsFix = (g, S, y) => { for (const [a, z, i, c] of g.seats || []) if (y >= a && y <= z) S[i] = c < 0 ? g.nodes[i].seat : c; return S; };
/** 各节点的名字：治所那一州当年叫什么；重名的只给第一处；个别开局另用通名 */
function called(g, S, y, y0 = y) { const seen = new Set(), N = g.nodes.map((q, i) => { const a = S[i] >= 0 ? nameAt(S[i], y) : null, n = a && !a.none && !seen.has(a.n) ? a.n : q.n; seen.add(n); return n; }); for (const [a, z, i, n, lim] of g.names || []) if (y >= a && y <= z && !(y0 >= lim)) N[i] = n; return N; }
/** y0 年开局、演到 y 年时的地名：治所仍在开局时的地方（专表另有订正的除外），只换叫法 */
const NM = new Map(); /* 逐年叫法另存一处，不与道路表相挤 */
export function namesAt(key, y0, y) { const k = key + y0 + '/' + y; let N = NM.get(k); if (!N) { if (NM.size > 2000) NM.clear(); const g = graph(key); NM.set(k, N = called(g, seatsFix(g, seatsAt(g, y0), y), y, y0)); } return N; }
/** 同一张图，换上某年的地名、人口、险要与道路 */
export function graphAt(key, y) {
  const g = graph(key); if (!g || y == null || !W.names.length) return g; return road('g' + key + y, () => {
    const land = g.land ||= landOn(g.nodes, false), P = land.pop(y), q0 = land.geo(y), F = land.food(y), S = seatsFix(g, seatsAt(g, y), y), N = called(g, S, y); const nodes = g.nodes.map((q, i) => { return { ...q, seat: S[i], n: N[i], old: q.n, pop: [P[i], P[i], P[i], P[i]], fort: q0.fort[i], horse: q0.horse[i], trade: q0.trade[i], mia: q0.mia[i], cold: q0.cold[i], food: F[i] }; });
    const adjAt = z => road('a' + key + span(z), () => adjFor(g, span(z))); return { ...g, y, nodes, land, adjAt, adj: adjAt(y), nm: z => namesAt(key, y, z) };
  });
}

// 远渡重洋之力，随时代而长：能越几度海面
export const seaReach = y => y < -600 ? 5 : y < 400 ? 8 : y < 1000 ? 11 : y < 1420 ? 14 : y < 1520 ? 40 : y < 1800 ? 75 : 200;
/** 全球某年的道路。远洋航线开辟之前不通；关隘、运河、铁路依当年 */
function worldAdj(y) {
  return road('w' + (y = span(y)), () => { const reach = seaReach(y), out = W.adj.map((l, i) => l.flatMap(({ to, e }) => { const r = roadAt(i, to, y), sea = (r?.t || e.t) === '海', ok = !sea ? true : r ? r.hard < .985 : !e.far && e.d <= Math.max(6, reach) || e.d <= reach; if (!ok) return []; const hard = r ? r.hard : e.far ? Math.min(.9, e.hard + (y < 1600 ? .2 : y < 1850 ? .1 : 0)) : bare(i, to, e, y); return [{ to, t: r?.t || e.t, hard, d: e.d, step: sea ? 1 + e.d / 9 : 1, far: e.far, ...(r?.n ? { pass: r.n } : {}), ...(e.sites?.length ? { sites: e.sites } : {}) }]; }));
    for (const r of roadsNew()) { const x = roadAt(r.a, r.b, y); if (!x || x.hard >= .985 || out[r.a].some(e => e.to === r.b)) continue; const d = arcDeg([W.p[r.a].lon, W.p[r.a].lat], [W.p[r.b].lon, W.p[r.b].lat]), o = { t: x.t, hard: x.hard, d, step: x.t === '海' ? 1 + d / 9 : 1, far: x.t === '海' && d > 6, ...(x.n ? { pass: x.n } : {}) }; out[r.a].push({ to: r.b, ...o }); out[r.b].push({ to: r.a, ...o }); } return out; });
}
let wland = null;
/** 全球细州之图；y 定人口、航海与地名，zone 为战场所及之州（省略则全球） */
export function worldGraph(y, zone) {
  const era = ERA_IDX(y), inZ = zone ? (s => i => s.has(i))(zone instanceof Set ? zone : new Set(zone)) : () => true, land = wland ||= landOn(W.p, true), P = land.pop(y), q0 = land.geo(y), F = land.food(y); let pop = 0, c = 0; for (const p of W.p) if (inZ(p.i)) { pop += P[p.i]; c++; } const avg = pop / Math.max(1, c);
  const nodes = W.p.map((p, i) => { const a = nameAt(i, y); return { i, id: p.id, n: a.n, up: a.s, t: p.t, pop: [P[i], P[i], P[i], P[i]], fort: q0.fort[i], horse: q0.horse[i], trade: q0.trade[i], mia: q0.mia[i], cold: q0.cold[i], food: F[i], leg: p.leg, sites: p.sites?.length ? p.sites : [a.n], core: inZ(i), x: p.x, y: p.y, lon: p.lon, lat: p.lat, w: Math.min(2.2, .35 + .65 * P[i] / avg) }; });
  const cut = A => zone ? A.map((l, i) => inZ(i) ? l.filter(e => inZ(e.to)) : []) : A, seen = new Map(), adjAt = z => { const k = span(z); let v = seen.get(k); if (!v) seen.set(k, v = cut(worldAdj(z))); return v; };
  return { key: 'world', world: true, y, era, span: 58, nodes, land, adjAt, adj: adjAt(y), by: Object.fromEntries(nodes.map(q => [q.id, q.i])), cells: nodes.reduce((s, n) => s + (n.core ? n.w : 0), 0) };
}
export const degs = (a, b) => arcDeg([a.lon, a.lat], [b.lon, b.lat]);
