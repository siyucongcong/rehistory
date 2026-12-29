// 人口、收成、气候、地势：按年份查数。数据由 tools/land/build.mjs 汇成 data/land.json；依据另存 landnote.json，点开州郡时才载入
import { W } from './world.js';
let D = null, memo = new Map(), NT = null; const has = () => !!D;
export const setLand = o => { D = o; memo = new Map(); };
const put = (k, f) => { let v = memo.get(k); if (!v) { if (memo.size > 400) memo.clear(); memo.set(k, v = f()); } return v; }, OLD = [117, 750, 1644, 1861];
/** 平列 [年,值,…] 线性插值 */
const lerp = (A, y) => { const n = A.length; if (y <= A[0]) return A[1]; if (y >= A[n - 2]) return A[n - 1]; let i = 0; while (A[i + 2] <= y) i += 2; return A[i + 1] + (A[i + 3] - A[i + 1]) * (y - A[i]) / (A[i + 2] - A[i]); };
/** 平列 [年,值,…] 自该年起取其值 */
const step = (A, y) => { let v = A[1]; for (let i = 0; i < A.length; i += 2) if (A[i] <= y) v = A[i + 1]; else break; return v; };
const old = (p, y) => { const a = p.pop; if (y <= OLD[0]) return a[0]; for (let i = 0; i < 3; i++) if (y <= OLD[i + 1]) { const f = (y - OLD[i]) / (OLD[i + 1] - OLD[i]); return Math.max(.1, a[i]) ** (1 - f) * Math.max(.1, a[i + 1]) ** f; } return a[3]; };
/** 某年各州人口（万） */
export const popOf = y => put('p' + (y = Math.round(y)), () => {
  const o = new Float32Array(W.p.length); W.r.forEach((r, k) => { const A = D?.pop[k]; if (!A) { for (const i of r.m) o[i] = old(W.p[i], y); return; } let i = 0; while (i < A.length - 2 && A[i + 1][0] <= y) i++; const a = A[i], b = A[i + 1] || a, f = b[0] > a[0] ? Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0]))) : 0, v = a[1] > 0 && b[1] > 0 ? a[1] ** (1 - f) * b[1] ** f : a[1] * (1 - f) + b[1] * f; r.m.forEach((c, j) => { o[c] = Math.max(.02, v * (a[3 + j] * (1 - f) + b[3 + j] * f) / 1000); }); }); return o; });
/** 一州在太平年景下养得起多少人：取前后百余年史上所达之峰，免得把当年战乱造成的凋敝当作常态 */
export const roomOf = y => put('r' + (y = Math.round(y)), () => { const o = popOf(y).slice(); for (const [d, k] of [[-120, 1], [-80, 1], [-40, 1], [40, .97], [80, .92]]) { const q = popOf(Math.min(2026, y + d)); for (let i = 0; i < o.length; i++) o[i] = Math.max(o[i], q[i] * k); } return o; });
/** 该州当年人口数字的来历：0 当时户册，1 学者估计，2 推算 */
export function popKind(i, y) { const A = D?.pop[W.p[i].r]; if (!A) return 2; let k = 0; while (k < A.length - 1 && A[k + 1][0] <= y) k++; const a = A[k], b = A[k + 1]; const near = b && b[0] - y < y - a[0] ? k + 1 : k; return Math.abs(A[near][0] - y) > 60 && A[near][2] === 0 ? 1 : A[near][2]; }
/** 某州历代人口的立论年份：[年, 万人, 来历] */
export function popLine(i) { const p = W.p[i], A = D?.pop[p.r]; if (!A) return [[-1250, popOf(-1250)[i], 2], [2026, popOf(2026)[i], 2]]; const j = W.r[p.r].m.indexOf(i); return A.map(a => [a[0], a[1] * a[3 + j] / 1000, a[2]]); }
/** 某个战场名在这一年说得通吗：古城已废、新城未建、名字未改者不用 */
/** 某州另外补的战场名 */
export const moreSites = id => D?.more?.[id] || [];
export const siteOk = (n, y, at) => { const w = at && D?.sites?.[n + '@' + at] || D?.sites?.[n]; if (!w) return true; for (let k = 0; k < w.length; k += 2) if ((w[k] == null ? !k : y >= w[k]) && (w[k + 1] == null || y <= w[k + 1])) return true; return false; };
/** 产粮等级 1–5 */
const FOOD = { 平: 3.2, 水: 3.6, 丘: 2.6, 海: 2.4, 山: 1.9, 高: 1.8, 草: 1.2, 漠: 1.2 };
export const foodOf = y => put('f' + (y = Math.round(y)), () => Float32Array.from(W.p, p => D?.food[p.i] ? step(D.food[p.i], y) : FOOD[p.t] || 2.4));
/** 气候造成的收成指数，1 为长期平均 */
export const climOf = y => put('c' + (y = Math.round(y)), () => { const z = D ? D.zones.map(q => lerp(q.s, y) / 100) : []; return Float32Array.from(W.p, p => { const k = D?.rz[p.r] ?? -1; return k >= 0 ? z[k] : 1; }); });
export const zoneAt = i => { const k = D?.rz[W.p[i].r] ?? -1; return k >= 0 ? { k, ...D.zones[k] } : null; };
/** 人均的工业与动员能力，以同时代的农业国为 1；两个历史节点之间按年推移，1650 年以前各地相同 */
export const indOf = y => put('i' + (y = Math.min(2026, Math.round(y))), () => { const L = D?.ind || [], at = k => { const own = W.nodes.find(n => n.y === L[k][0])?.own; return own ? i => own[i] >= 0 ? L[k][1][own[i]] : 1 : () => 1; }; if (!L.length || y <= 1650) return new Float32Array(W.p.length).fill(1); let k = 0; while (k < L.length - 1 && L[k + 1][0] <= y) k++; if (y < L[0][0]) { const a = at(0), f = (y - 1650) / (L[0][0] - 1650); return Float32Array.from(W.p, p => 1 + (a(p.i) - 1) * f); } const a = at(k), b = L[k + 1] ? at(k + 1) : a, f = L[k + 1] ? (y - L[k][0]) / (L[k + 1][0] - L[k][0]) : 0; return Float32Array.from(W.p, p => a(p.i) * (1 - f) + b(p.i) * f); });
/** 险、瘴、寒、马、商 */
const KEY = { fort: '险', mia: '瘴', cold: '寒', horse: '马', trade: '商' };
export const geoOf = y => put('g' + (y = Math.round(y)), () => { const o = {}; for (const k in KEY) o[k] = Float32Array.from(W.p, p => { const A = D?.geo[p.i]?.[KEY[k]]; return A ? step(A, y) : p[k] || 0; }); return o; });
let RD = null, RF = null; const rkey = (a, b) => a < b ? a * 1000 + b : b * 1000 + a, roads = () => { if (RF !== D) { RF = D; RD = new Map((D?.road || []).map((r, i) => [rkey(r[0], r[1]), { a: r[0], b: r[1], t: r[2], h: r[3], n: r[4], add: r[5], i }])); } return RD; };
/** 某条路当年的类别、难度与关津名；未曾改过的返回 null */
export function roadAt(a, b, y) { const r = roads().get(rkey(a, b)); if (!r) return null; let n = ''; for (let i = 0; i < r.n.length; i += 2) if (r.n[i] <= y) n = r.n[i + 1]; return { t: r.t, hard: step(r.h, y), n, i: r.i }; }
/** 地形表里原先没有、史上确有的大路 */
export const roadsNew = () => [...roads().values()].filter(r => r.add);
export const EVK = ['旱灾', '洪水', '寒灾', '蝗灾', '瘟疫', '地震'];
/** 起于 y0（含）至 y1（不含）之间、见于史书的天灾 */
export const eventsIn = (y0, y1) => (D?.ev || []).filter(e => e[0] >= y0 && e[0] < y1).map(([a, b, k, v, at, n, d, src]) => ({ a, b, k, v, at, n, d, src }));
/** 天灾总表（引擎自取） */
export const eventsAll = () => D?.ev || [];
/** 依据：某州某年人口、产粮、地势各据何书 */
export async function notes(i, y) { if (!has()) return null; await window.I18N?.pack('land'); NT ||= fetch('data/landnote.json').then(r => r.json()).catch(() => { NT = null; return null; }); const N = await NT; if (!N) return null; const A = D.pop[W.p[i].r]; let k = 0; if (A) { while (k < A.length - 1 && A[k + 1][0] <= y) k++; if (A[k + 1] && A[k + 1][0] - y < y - A[k][0]) k++; } return { pop: A ? { y: A[k][0], t: N.pop[W.p[i].r]?.[k] || '' } : null, food: N.food[i] || '', geo: N.geo[i] || '', zone: N.zone[D.rz[W.p[i].r]] || '', all: A ? popLine(i).map((q, j) => ({ y: q[0], v: q[1], k: q[2], t: N.pop[W.p[i].r]?.[j] || '' })) : null }; }
/** 每平方公里人数 */
export const density = (i, pop) => pop * 1e4 / (W.p[i].area * 12388);

// —— 推演图上的节点：可能是一个细州，也可能合并了几个 ——
/** 天灾总表里每条灾害的类别字 */
export const EVC = '旱涝寒蝗疫震';
/** 时代早晚与草原、山林部族的动员：成年男子几乎人人可以上阵，农耕地区只有百分之一二 */
export const mobAt = y => y < 1450 ? 9 : y < 1650 ? 9 - (y - 1450) * .02 : y < 1850 ? 5 - (y - 1650) * .021 : y < 1920 ? .8 - (y - 1850) * .0114 : 0;
/** 某人的故地当年住的是部众还是编户：1 为全是部众，0 为全是编户 */
export function homeWild(loc, y) {
  if (!loc) return null; const P = popOf(y = Math.max(-1250, Math.min(2026, Math.round(y)))); let b = null, bd = 1e9; for (const p of W.p) { const u = (p.lon - loc[0]) * Math.cos(loc[1] * Math.PI / 180), v = p.lat - loc[1], d = u * u + v * v; if (d < bd) { bd = d; b = p; } }
  return b ? Math.max(0, Math.min(1, (5 - P[b.i] * 1e4 / (b.area * 12388)) / 4)) : null;
}
/**
 * 某张推演图的人口、收成、气候、地势与天灾。M[i] 为第 i 节点所辖细州（世界图为 null，即一州一节点）
 * pop room：万人；food 1–5；clim 收成指数；geo：fort mia cold horse trade tribe；events(y)：当年见于史书的天灾
 */
export function landOn(nodes, world) {
  const N = nodes.length, M = world ? null : nodes.map(q => q.m.length ? q.m : [Math.max(0, q.seat)]), S = nodes.map(q => world ? q.i : q.seat >= 0 ? q.seat : M[q.i][0]), kept = new Map(), keep = (k, f) => { let v = kept.get(k); if (!v) { if (kept.size > 500) kept.clear(); kept.set(k, v = f()); } return v; }, now = y => Math.min(2026, Math.round(y));
  const sum = A => M ? Float32Array.from(M, m => { let s = 0; for (const c of m) s += A[c]; return s; }) : A, mean = (A, y) => { if (!M) return A; const P = popOf(y); return Float32Array.from(M, m => { let s = 0, w = 0; for (const c of m) { s += A[c] * P[c]; w += P[c]; } return s / (w || 1); }); }, most = (A, y) => M ? mean(A, y).map((v, i) => Math.max(v, A[S[i]])) : A, area = nodes.map((q, i) => (M ? M[i] : [i]).reduce((s, c) => s + W.p[c].area, 0) * 12388);
  const o = { seat: S, pop: y => keep('p' + (y = now(y)), () => sum(popOf(y))), room: y => keep('r' + (y = now(y)), () => sum(roomOf(y))), food: y => keep('f' + (y = now(y)), () => mean(foodOf(y), y)), clim: y => keep('c' + (y = now(y)), () => mean(climOf(y), y)), ind: y => keep('i' + (y = now(y)), () => mean(indOf(y), y)), zone: S.map(c => D?.rz[W.p[c].r] ?? -1),
    geo: y => keep('g' + (y = now(y)), () => { const g = geoOf(y), P = o.pop(y); return { fort: M ? Float32Array.from(S, c => g.fort[c]) : g.fort, mia: mean(g.mia, y), cold: mean(g.cold, y), horse: most(g.horse, y), trade: most(g.trade, y), tribe: Float32Array.from(P, (v, i) => Math.max(0, Math.min(1, (5 - v * 1e4 / area[i]) / 4))) }; }),
    events: y => keep('e' + y, () => { if (!o.ev) { const of = new Int16Array(W.p.length).fill(-1), P = popOf(1000); if (M) M.forEach((m, i) => m.forEach(c => { of[c] = i; })); else of.forEach((_, i) => { of[i] = i; }); o.ev = (D?.ev || []).map(([a, b, k, v, at, n, d, src]) => { const w = new Map(); for (const c of at) if (of[c] >= 0) w.set(of[c], (w.get(of[c]) || 0) + P[c]); const L = [...w].map(([i, x]) => [i, M ? Math.min(1, x / Math.max(.01, M[i].reduce((s, c) => s + P[c], 0))) : 1]).filter(x => x[1] > .12); return { a, b, k, v, at: L, n, d, src }; }).filter(e => e.at.length); } return o.ev.filter(e => e.a <= y && e.b >= y); }) };
  return o;
}
