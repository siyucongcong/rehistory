// 战线：按经纬度把州切开。史料里的战线不沿州界走，这里用折线或圈地把一个州分给几方，再把切好的界线交给地图去画
import { W, WX, line } from './world.js';
import { proj } from './proj.js';

const PAD = 60;
/** 经纬度折线 → 世界坐标，并在各点之间补成平顺的曲线（n 为每段补几点） */
export function curve(L, n = 6) {
  const P = L.map(q => proj(q[0], q[1])); if (P.length < 3 || n < 2) return P; const o = [];
  for (let i = 0; i < P.length - 1; i++) { const a = P[i - 1] || P[i], b = P[i], c = P[i + 1], d = P[i + 2] || c; for (let j = 0; j < n; j++) { const t = j / n, u = t * t, v = u * t, f = k => b[k] + .5 * ((c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * v); o.push([f(0), f(1)]); } } o.push(P[P.length - 1]); return o;
}
/** 折线右手一侧围成的圈：两端顺势延长到方框 B 上，再沿方框顺时针接回来 */
function side(L, B) {
  const [x0, y0, x1, y1] = B, ray = (p, q) => { let dx = p[0] - q[0], dy = p[1] - q[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; const t = Math.min(dx > 1e-9 ? (x1 - p[0]) / dx : dx < -1e-9 ? (x0 - p[0]) / dx : 1e9, dy > 1e-9 ? (y1 - p[1]) / dy : dy < -1e-9 ? (y0 - p[1]) / dy : 1e9); return [p[0] + dx * t, p[1] + dy * t]; };
  const S = ray(L[0], L[1]), E = ray(L[L.length - 1], L[L.length - 2]), w = x1 - x0, h = y1 - y0, T = 2 * (w + h), at = ([x, y]) => { const d = [Math.abs(y - y0), Math.abs(x - x1), Math.abs(y - y1), Math.abs(x - x0)], m = d.indexOf(Math.min(...d)); return [x - x0, w + y - y0, w + h + x1 - x, 2 * w + h + y1 - y][m]; };
  const o = [S, ...L, E], a = at(E); let b = at(S); if (b <= a) b += T; for (const [t, p] of [[0, [x0, y0]], [w, [x1, y0]], [w + h, [x1, y1]], [2 * w + h, [x0, y1]]].flatMap(([t, p]) => [[t, p], [t + T, p]]).sort((m, n) => m[0] - n[0])) if (t > a && t < b) o.push(p); return o;
}
const inside = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const boxOf = P => { const b = [1e9, 1e9, -1e9, -1e9]; for (const [x, y] of P) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); } return b; };
const meet = (a, b) => a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
/** 点是否在某州之内（用最细的界线） */
function cellHas(i, x, y) { const b = W.p[i].box; if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) return false; let c = false; for (const k of W.of[i]) { const p = line(W.arcs[k], 0); for (let j = 0; j + 3 < p.length; j += 2) { const y0 = p[j + 1], y1 = p[j + 3]; if ((y0 > y) !== (y1 > y) && x < (p[j + 2] - p[j]) * (y - y0) / (y1 - y0) + p[j]) c = !c; } } return c; }

/** 一步战局的几道线、几个圈 → 分区。Z: [{k 线|界|圈|片（界和片只分归属，不画成战线）, l 左方, r 右方, p:[[经,纬]…], s 只管哪些州（空则全部）, q 大致}]，国号已换成序号，-1 表示不改 */
export function zones(Z) {
  const o = [], B = [1e9, 1e9, -1e9, -1e9], grow = b => { B[0] = Math.min(B[0], b[0]); B[1] = Math.min(B[1], b[1]); B[2] = Math.max(B[2], b[2]); B[3] = Math.max(B[3], b[3]); }; /* 各道线共用一个方框，延长出去的部分才会重合 */ for (const z of Z) { for (const i of z.s || W.p.map(p => p.i)) grow(W.p[i].box); grow(boxOf(z.p.map(q => proj(q[0], q[1])))); } B[0] -= PAD; B[1] -= PAD; B[2] += PAD; B[3] += PAD;
  for (const z of Z) { const S = z.s ? new Set(z.s) : null, ring = z.k === '圈' || z.k === '片', P = curve(ring ? [...z.p, z.p[0]] : z.p, z.p.length > 60 ? 3 : 6); if (ring) { P.pop(); o.push({ o: z.l, P, S, q: z.q, b: boxOf(P), no: z.k === '片' }); continue; }
    for (const [k, L] of [[z.r, P], [z.l, [...P].reverse()]]) if (k >= 0) { const G = side(L, B); o.push({ o: k, P: G, S, q: z.q, b: boxOf(G), no: z.k === '界' }); } } return o;
}
/** 各州治所归谁：在圈内的改归圈主 */
export function seats(own, zs) { const a = own.slice(); for (const z of zs) for (const p of W.p) if ((!z.S || z.S.has(p.i)) && p.x >= z.b[0] && p.x <= z.b[2] && p.y >= z.b[1] && p.y <= z.b[3] && inside(z.P, p.x, p.y)) a[p.i] = z.o; return a; }
/** 切开。own 切之前的归属，out 各州治所的归属 → {arcs 界线, subs:[{p 母州, o 归属}], front 战线所在的各段, at(州,x,y) 该点归谁} */
export function cut(own, out, zs) {
  const at = (c, x, y) => { let o = own[c]; for (const z of zs) if ((!z.S || z.S.has(c)) && x >= z.b[0] && x <= z.b[2] && y >= z.b[1] && y <= z.b[3] && inside(z.P, x, y)) o = z.o; return o; };
  const subs = [], key = new Map(), N = W.p.length, id = (c, x, y) => { if (c < 0) return -1; const o = at(c, x, y); if (o === out[c]) return c; const k = c * 4096 + o; let i = key.get(k); if (i == null) { key.set(k, i = N + subs.length); subs.push({ p: c, o }); } return i; };
  const E = [], had = new Set(); /* 一道线分两方时，两方的圈共用这条边，只留一条 */ zs.forEach((z, n) => { for (let i = 0; i < z.P.length; i++) { const a = z.P[i], b = z.P[(i + 1) % z.P.length]; const A = a[0].toFixed(3) + ',' + a[1].toFixed(3), B = b[0].toFixed(3) + ',' + b[1].toFixed(3), K = A < B ? A + ';' + B : B + ';' + A; if (A === B || had.has(K)) continue; had.add(K); E.push({ a, b, n, t: [], b4: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])] }); } });
  const X = (ax, ay, bx, by, cx, cy, dx, dy) => { const D = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx); if (!D) return null; const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / D, u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / D; return t >= 0 && t < 1 && u >= 0 && u < 1 ? [t, u] : null; };
  for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) if (E[i].n !== E[j].n && meet(E[i].b4, E[j].b4)) { const h = X(...E[i].a, ...E[i].b, ...E[j].a, ...E[j].b); if (h) { E[i].t.push(h[0]); E[j].t.push(h[1]); } }
  const arcs = [], push = (p, l, r) => { const b = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < p.length; i += 2) { b[0] = Math.min(b[0], p[i]); b[2] = Math.max(b[2], p[i]); b[1] = Math.min(b[1], p[i + 1]); b[3] = Math.max(b[3], p[i + 1]); } arcs.push({ l, r, z: [Float32Array.from(p)], box: b }); };
  for (const a of W.arcs) {
    const H = E.filter(e => meet(e.b4, a.box)), p = line(a, 0); if (!H.length) { const x = p[0], y = p[1], l = id(a.l, x, y), r = id(a.r, x, y); arcs.push(l === a.l && r === a.r ? a : { ...a, l, r, z: a.z }); continue; }
    let run = [], L = null, R = null; const seg = (x0, y0, x1, y1) => { const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, l = id(a.l, mx, my), r = id(a.r, mx, my); if (run.length && (l !== L || r !== R)) { push(run, L, R); run = []; } if (!run.length) { run.push(x0, y0); L = l; R = r; } run.push(x1, y1); };
    for (let i = 0; i + 3 < p.length; i += 2) { const x0 = p[i], y0 = p[i + 1], x1 = p[i + 2], y1 = p[i + 3], b = [Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)], ts = []; for (const e of H) if (meet(e.b4, b)) { const h = X(x0, y0, x1, y1, ...e.a, ...e.b); if (h) { ts.push(h[0]); e.t.push(h[1]); } } ts.sort((m, n) => m - n); let q = [x0, y0]; for (const t of ts) { const w = [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]; seg(...q, ...w); q = w; } seg(...q, x1, y1); } if (run.length) push(run, L, R);
  }
  const front = []; let hint = -1; const find = (x, y) => { if (hint >= 0 && cellHas(hint, x, y)) return hint; for (const p of W.p) if (cellHas(p.i, x, y)) return hint = p.i; return -1; };
  for (const e of E) { const T = [0, ...e.t.sort((m, n) => m - n), 1], dx = e.b[0] - e.a[0], dy = e.b[1] - e.a[1], l = Math.hypot(dx, dy), nx = -dy / l * .004, ny = dx / l * .004; for (let i = 0; i + 1 < T.length; i++) { if (T[i + 1] - T[i] < 1e-9) continue; const m = (T[i] + T[i + 1]) / 2, x = e.a[0] + dx * m, y = e.a[1] + dy * m, c = find(x, y); if (c < 0) continue; const R = id(c, x + nx, y + ny), Lf = id(c, x - nx, y - ny); if (R === Lf) continue; const s = [e.a[0] + dx * T[i], e.a[1] + dy * T[i], e.a[0] + dx * T[i + 1], e.a[1] + dy * T[i + 1]]; push(s, SIDE > 0 ? R : Lf, SIDE > 0 ? Lf : R); if (zs[e.n].no) continue; const f = front[front.length - 1], q = !!zs[e.n].q; if (f && f.q === q && Math.hypot(f.p[f.p.length - 2] - s[0], f.p[f.p.length - 1] - s[1]) < .01) f.p.push(s[2], s[3]); else front.push({ q, p: s }); } }
  return { arcs, subs, front, at };
}
/** 弧的 l 一侧在行进方向的哪边：一为右（屏幕坐标，y 向下），负一为左 */
let SIDE = -1; export function setSide() { for (const a of W.arcs) { if (a.l < 0 || a.r < 0) continue; const p = line(a, 0), dx = p[2] - p[0], dy = p[3] - p[1], l = Math.hypot(dx, dy); if (l < 1) continue; const x = (p[0] + p[2]) / 2 - dy / l * .02, y = (p[1] + p[3]) / 2 + dx / l * .02; if (cellHas(a.l, x, y)) return SIDE = 1; if (cellHas(a.r, x, y)) return SIDE = -1; } }
