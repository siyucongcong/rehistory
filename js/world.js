// 世界图：州郡、道路、共用边界弧、历代地名与列国疆域。所有填色、州界、国界、海岸都由同一批弧拼成，故处处密合
import { WX, WY, arcDeg } from './proj.js';
export { WX, WY };
export const TERR = { 平: '平原', 丘: '丘陵', 山: '山地', 高: '高原', 漠: '荒漠', 草: '草原', 水: '水乡', 海: '海岛' };
const TOL = [0, .7, 1.8, 4.2]; // 抽稀诸级之容差（世界单位）
export const W = { p: [], r: [], e: [], adj: [], arcs: [], by: new Map(), rid: new Map(), rivers: [], wall: [], ready: false, names: [], nodes: [], years: [] };

const dec = s => { const a = []; let v = 0, m = 1; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); if (c >= 82) { v += (c - 82) * m; m *= 46; } else { v += (c - 36) * m; a.push(v & 1 ? -(v + 1) / 2 : v / 2); v = 0; m = 1; } } return a; };
const pts = (s, q) => { const a = dec(s), o = new Float32Array(a.length); let x = 0, y = 0; for (let i = 0; i < a.length; i += 2) { o[i] = (x += a[i]) / q; o[i + 1] = (y += a[i + 1]) / q; } return o; };
/** 道格拉斯—普克抽稀，端点不动 */
function thin(p, tol) {
  const n = p.length / 2; if (n < 3 || !tol) return p; const keep = new Uint8Array(n), st = [0, n - 1], T = tol * tol; keep[0] = keep[n - 1] = 1; const loop = p[0] === p[2 * n - 2] && p[1] === p[2 * n - 1]; if (loop) { let m = 0, mi = 1; for (let i = 1; i < n - 1; i++) { const d = (p[2 * i] - p[0]) ** 2 + (p[2 * i + 1] - p[1]) ** 2; if (d > m) { m = d; mi = i; } } keep[mi] = 1; st.length = 0; st.push(0, mi, mi, n - 1); }
  while (st.length) { const b = st.pop(), a = st.pop(); if (b - a < 2) continue; const ax = p[2 * a], ay = p[2 * a + 1], dx = p[2 * b] - ax, dy = p[2 * b + 1] - ay, L = dx * dx + dy * dy; let m = -1, mi = -1; for (let i = a + 1; i < b; i++) { const ux = p[2 * i] - ax, uy = p[2 * i + 1] - ay; let t = L ? (ux * dx + uy * dy) / L : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = ux - t * dx, ey = uy - t * dy, d = ex * ex + ey * ey; if (d > m) { m = d; mi = i; } } if (m > T) { keep[mi] = 1; st.push(a, mi, mi, b); } }
  let c = 0; for (let i = 0; i < n; i++) c += keep[i]; if (loop && c < 4) { return p.length > 12 ? thin(p, tol / 3) : p; } const o = new Float32Array(c * 2); let j = 0; for (let i = 0; i < n; i++) if (keep[i]) { o[j++] = p[2 * i]; o[j++] = p[2 * i + 1]; } return o;
}
/** 载入 world.json（已解析之对象） */
export function setWorld(w) {
  W.r = w.r.map(([id, n, sec], i) => ({ i, id, n, sec, m: [] })); W.p = w.p.map(([id, n, x, y, lon, lat, r, t, pop, fort, horse, trade, leg, sites, area], i) => { W.r[r].m.push(i); return { i, id, n, x, y, lon, lat, r, t, pop, fort, horse, trade, leg, sites, area }; });
  W.by = new Map(W.p.map(p => [p.id, p.i])); W.rid = new Map(W.r.map(r => [r.id, r.i])); W.adj = W.p.map(() => []); W.e = w.e.map(([a, b, t, hard, d, far, sites]) => { const e = { a, b, t, hard, d, far: !!far, sites }; W.adj[a].push({ to: b, e }); W.adj[b].push({ to: a, e }); return e; });
  W.arcs = w.a.map(([l, r, a, b, s]) => { const p = pts(s, w.q); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); } return { l, r, a, b, z: [p], box: [x0, y0, x1, y1] }; });
  W.of = W.p.map(() => []); W.arcs.forEach((a, k) => { if (a.l >= 0) W.of[a.l].push(k); if (a.r >= 0) W.of[a.r].push(k); }); for (const p of W.p) { const b = [1e9, 1e9, -1e9, -1e9]; for (const k of W.of[p.i]) { const q = W.arcs[k].box; b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[2]); b[3] = Math.max(b[3], q[3]); } p.box = b; }
  W.touch = W.p.map(() => []); for (const a of W.arcs) if (a.l >= 0 && a.r >= 0) { if (!W.touch[a.l].includes(a.r)) W.touch[a.l].push(a.r); if (!W.touch[a.r].includes(a.l)) W.touch[a.r].push(a.l); }
  /* 紧贴大陆的极小地块（香港、澳门）：缩小时也要看得见名字、点得中 */ W.tiny = W.p.filter(p => p.area < .1 && W.touch[p.i].some(j => W.p[j].area >= 1)); for (const p of W.tiny) p.tiny = p.x > W.p[W.touch[p.i][0]].x + 3 ? 1 : -1;
  W.rivers = w.v.map(([n, g, s]) => ({ n, g, z: [pts(s, w.q)] })); W.wall = w.wall; W.ready = true; return W;
}
/** 某弧在某级之点列 */
export const line = (a, g) => a.z[g] || (a.z[g] = thin(a.z[0], TOL[g]));
/** 每单位若干屏素时，用第几级 */
export const level = k => { let g = 0; while (g < 3 && TOL[g + 1] * k < .55) g++; return g; };
/** 诸州合成一形之环（有洞者亦在内）；has(i) 判在内与否，list 为在内诸州（省略则查全图） */
/** 内陆湖的岸线：沿水岸首尾相接成圈，陆地在外的那些圈就是湖。返回弧号之集 */
let lakeC = null; export function lakes() {
  if (lakeC) return lakeC; lakeC = new Set(); const at = new Map(), seen = new Set(), add = (n, k) => { const q = at.get(n); if (q) q.push(k); else at.set(n, [k]); }; W.arcs.forEach((a, k) => { if (a.l < 0 !== a.r < 0) { add(a.a, k); add(a.b, k); } });
  W.arcs.forEach((a, k0) => { if (a.l < 0 === a.r < 0 || seen.has(k0)) return; const q = [k0]; seen.add(k0); let S = 0; for (let h = 0; h < q.length; h++) { const z = W.arcs[q[h]], p = line(z, 1), f = z.l >= 0 ? 1 : -1; for (let i = 2; i < p.length; i += 2) S += f * (p[i - 2] * p[i + 1] - p[i] * p[i - 1]); for (const n of [z.a, z.b]) for (const k of at.get(n)) if (!seen.has(k)) { seen.add(k); q.push(k); } } if (S > 0) for (const k of q) lakeC.add(k); }); return lakeC;
}
export function rings(has, g, list) {
  const at = new Map(), all = [], put = k => { const a = W.arcs[k], L = a.l >= 0 && has(a.l), R = a.r >= 0 && has(a.r); if (L === R) return; const o = { p: line(a, g), f: L, s: L ? a.a : a.b, e: L ? a.b : a.a, u: 0 }; all.push(o); const q = at.get(o.s); if (q) q.push(o); else at.set(o.s, [o]); };
  if (list) { const seen = new Set(); for (const i of list) for (const k of W.of[i]) if (!seen.has(k)) { seen.add(k); put(k); } } else for (let k = 0; k < W.arcs.length; k++) put(k);
  const out = []; for (const s of all) { if (s.u) continue; const ring = []; let c = s; for (;;) { c.u = 1; const p = c.p, n = p.length; if (c.f) for (let i = 0; i < n - 2; i++) ring.push(p[i]); else for (let i = n - 2; i > 0; i -= 2) ring.push(p[i], p[i + 1]); if (c.e === s.s) break; const q = at.get(c.e); let x = null; if (q) for (const t of q) if (!t.u) { x = t; break; } if (!x) break; c = x; } if (ring.length > 5) out.push(ring); } return out;
}
const addRing = (P, r, dx = 0) => { P.moveTo(r[0] + dx, r[1]); for (let i = 2; i < r.length; i += 2) P.lineTo(r[i] + dx, r[i + 1]); P.closePath(); };
export const pathOf = rs => { const P = new Path2D(); for (const r of rs) addRing(P, r); return P; };
export const strokeOf = (P, p) => { P.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) P.lineTo(p[i], p[i + 1]); };
const pc = new Map();
/** 单州之形 */
export function shape(i, g) { const k = i * 4 + g; let p = pc.get(k); if (!p) { let rs = [], q = g; while (!rs.length && q >= 0) rs = rings(j => j === i, q--, [i]); pc.set(k, p = { path: pathOf(rs), rs }); } return p; }
const inP = (p, X, y) => { const b = p.box; if (X < b[0] || X > b[2] || y < b[1] || y > b[3]) return false; let c = false; for (const r of shape(p.i, 0).rs) for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) if ((r[i + 1] > y) !== (r[j + 1] > y) && X < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
/** 某点是否落在这几个州里 */
export const within = (P, x, y) => { const X = ((x % WX) + WX) % WX; for (const p of P) if (inP(p, X, y) || inP(p, X + WX, y)) return true; return false; };
const DX = (a, b) => { let v = b - a; if (v > WX / 2) v -= WX; if (v < -WX / 2) v += WX; return v; };
/** 在一片相连的州里给 n 个字找位置：整行字都在自己境内，不压境内的州名，离中心最近。fit 为 2 表示整行都放得下 */
export function spot(P, n) {
  const x0 = P[0].x, R = P.map(p => [x0 + DX(x0, p.x), p.y, (p.box[2] - p.box[0]) * .4, (p.box[3] - p.box[1]) * .4, Math.sqrt(p.area || 1), p.i]); let cx = 0, cy = 0, w = 0, l = 0, h = 0; for (const [x, y, , , a] of R) { cx += x * a; cy += y * a; w += a; } cx /= w; cy /= w;
  const B = [1e9, 1e9, -1e9, -1e9]; for (const [x, y, u, v] of R) { l = Math.max(l, Math.abs(x - cx) + u); h = Math.max(h, Math.abs(y - cy) + v); B[0] = Math.min(B[0], x - u); B[1] = Math.min(B[1], y - v); B[2] = Math.max(B[2], x + u); B[3] = Math.max(B[3], y + v); }
  const hw = (17 * n - 4) / 5.2, fit = (x, y) => (within(P, x - hw, y) ? 1 : 0) + (within(P, x + hw, y) ? 1 : 0), V = (x, y) => within(P, x, y) ? fit(x, y) - (R.some(q => Math.abs(q[0] - x) < hw + 6 && Math.abs(q[1] - y) < 6.2) ? 1.2 : 0) - Math.hypot(x - cx, y - cy) / (l + h) : -9;
  let b = [V(cx, cy), cx, cy]; const t = (x, y) => { const v = V(x, y); if (v > b[0]) b = [v, x, y]; }; if (b[0] < 1.9) { for (let i = 0; i <= 12; i++) for (let j = 0; j <= 10; j++) t(B[0] + (B[2] - B[0]) * i / 12, B[1] + (B[3] - B[1]) * j / 10); for (const [x, y, , v] of R) { t(x, y); t(x, y - v * .6); t(x, y + v * .6); } }
  let at = P[0].i, ad = 1e9; for (const [x, y, , , , i] of R) { const v = Math.hypot(x - b[1], y - b[2]); if (v < ad) { ad = v; at = i; } } return { at, x: b[1], y: b[2], l: l * 1.7, h: h * 1.7, fit: fit(b[1], b[2]) };
}
/** 点落何州（世界坐标，x 不限于一周之内）；近岸小岛给些宽限 */
export function hitTest(x, y, slack = 0, ok) {
  if (slack) { const X = ((x % WX) + WX) % WX; let b = -1, bd = Math.min(5, slack * .6); for (const p of W.tiny) { if (ok && !ok(p.i)) continue; const d = Math.hypot(p.x - X, p.y - y); if (d < bd) { bd = d; b = p.i; } } if (b >= 0) return b; }
  for (const X of [((x % WX) + WX) % WX, ((x % WX) + WX) % WX + WX]) for (const p of W.p) if (inP(p, X, y)) return p.i;
  if (!slack) return -1; const X = ((x % WX) + WX) % WX; let b = -1, bd = slack; for (const p of W.p) { if (ok && !ok(p.i)) continue; let dx = Math.abs(p.x - X); if (dx > WX / 2) dx = WX - dx; const d = Math.hypot(dx, p.y - y); if (d < bd) { bd = d; b = p.i; } } return b;
}
export const dist = (a, b) => arcDeg([W.p[a].lon, W.p[a].lat], [W.p[b].lon, W.p[b].lat]);

// —— 历代地名与列国 ——
export function setEras(o) { W.names = o.names; W.nodes = o.nodes; W.years = o.nodes.map(n => n.y); for (const n of o.nodes) { const own = new Int16Array(W.p.length).fill(-1); n.st.forEach((s, j) => { let c = 0; for (const d of s.m) own[c += d] = j; }); n.own = own; } }
/** 某州某年之名：{n 名, s 上级政区, q 存疑, none 当时名称无考（沿用今名）} */
const A = (i, n, up) => globalThis.I18N?.on ? I18N.at(W.p[i].id, n, up) : n;
/** 供显示：英文界面下，同名两地的名字带有地区记号；要和别的中文比对时用 rawAt */
export function nameAt(i, y) { const a = rawAt(i, y); if (globalThis.I18N?.on) { a.n = A(i, a.n); a.s = A(i, a.s, 1); } return a; }
export function rawAt(i, y) { const L = W.names[i]; if (!L) return { n: W.p[i].n, s: '', none: 1 }; let r = null; for (const e of L) if (e[0] <= y) r = e; else break; const now = L[L.length - 1]; return r && r[1] ? { n: r[1], s: r[2] || '', q: r[3] ? 1 : 0, y: r[0] } : { n: now[1], s: '', none: 1 }; }
/** 最近而不晚于某年之节点 */
export const nodeAt = y => { let r = W.nodes[0]; for (const n of W.nodes) if (n.y <= y) r = n; return r; };
/** syn：从回顾历史搬过来的那一年，没有现成的历史地图时临时拼成 */
export const nodeOf = y => W.syn?.y === y ? W.syn : W.nodes.find(n => n.y === y);
