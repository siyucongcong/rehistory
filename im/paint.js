// 沉浸式 · 画稿：手绘的地图素材（unit.webp 一张大图）与人物头像（face/b/ 下每张 150 人，15 列 10 行）。没有画稿的由 art.js、who.js 的程序绘制补上
import { late, come, under } from '../js/ava.js';
const at = f => new URL(f, import.meta.url).href, cv = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const pull = src => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src; });
const json = f => fetch(at(f)).then(r => r.ok ? r.json() : null).catch(() => null);

// —— 地图素材 ——
let U = null, M = null; const seen = new Map();
export const unitsReady = Promise.all([json('./unit.json'), pull(at('./unit.webp')).then(im => window.createImageBitmap ? createImageBitmap(im).catch(() => im) : im).catch(() => null)]).then(([m, im]) => { if (m && im) { M = m; U = im; } });
const KIND = { ship: { jp: 'cn', so: 'cn', st: 'eu', me: 'eu', gun: 'eu' }, rider: { mod: 'gun' }, city: { in: 'me' }, crown: { me: 'eu', gun: 'eu', jp: 'cn', st: 'cn', so: 'cn' }, temple: { gun: 'eu', mod: 'eu', jp: 'cn', st: 'cn', so: 'cn' } };
/** 这件素材用哪张画稿 */
export function nameOf(n, o) {
  if (!M) return ''; const k = o.k || 'cn', has = v => M[v] ? v : ''; if (n === 'man') return has({ torch: 'man.torch', hoe: 'man.hoe', staff: 'man.staff', gift: 'man.gift', bag: 'man.bag' }[o.hold]) || has(o.hat === 'farm' ? 'man.farm' : 'man.' + k) || has('man.cn');
  if (n === 'city' && o.ruin) return has('city.ruin'); if (n === 'cart') return has('cart.' + (o.load || 'box')); if (n === 'cloud') return has(/^#[6-8]/.test(o.c || '') ? 'cloud.dark' : 'cloud'); if (n === 'bowl' && o.empty) return has('bowl.empty'); if (n === 'torn') return has('torn.' + (o.side || 0));
  return has(n + '.' + (KIND[n]?.[k] || k)) || has(n);
}
/** 画稿里的正红换成本方的颜色：只动红色系，保留明暗；肤色、木色、金色不受影响 */
function tint(c, w, h, col) {
  const T = [1, 3, 5].map(i => parseInt(col.slice(i, i + 2), 16)), I = c.getImageData(0, 0, w, h), d = I.data; for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 8) continue; const r = d[i], g = d[i + 1], b = d[i + 2], mn = Math.min(g, b), D = r - mn; if (r <= g || r <= b || D < 24) continue; const hue = (g - b) / D, sat = D / r, a = Math.min(1, Math.max(0, (.27 - hue) / .1)) * Math.min(1, Math.max(0, (hue + .34) / .1)) * Math.min(1, Math.max(0, (sat - .38) / .2)); if (!a) continue;
    const s = r / 205, m = Math.min(.55, Math.max(0, mn / r - .12)); for (let j = 0; j < 3; j++) { const v = T[j] * s, z = Math.min(255, v + (255 * Math.min(1, s) - v) * m); d[i + j] += (z - d[i + j]) * a; }
  } c.putImageData(I, 0, 0);
}
const DYE = new Set(['soldier', 'rider', 'man', 'ship', 'plane', 'city', 'tent', 'car', 'cart', 'tank', 'shield']), STAND = new Set(['soldier', 'rider', 'man', 'ship', 'tank', 'cannon', 'treb', 'ladder', 'cart', 'car', 'city', 'tent', 'house', 'temple', 'sack', 'candle', 'tablet', 'drum', 'stamp', 'pot']);
const BIG = { soldier: 1.12, rider: 1.08, man: 1.16, city: 1.18, ship: 1.12, stamp: 1.1, locust: 1.5, arrow: 1.3, rock: 1.1, coin: 1.15 };
/** 取画稿小图；box 是素材在图上的占位（左上右下） */
export function painted(n, o, d, box) {
  const id = nameOf(n, o); if (!id) return null; const col = DYE.has(n) && /^#[0-9a-f]{6}$/i.test(o.col || '') ? o.col : '', w0 = n === 'scroll' ? o.w ?? 1 : 1, key = `${id}|${col}|${w0}|${d}`; let q = seen.get(key); if (q) return q;
  const [sx, sy, sw, sh] = M[id], [x0, y0, x1, y1] = box, s = Math.min((x1 - x0) / sw, (y1 - y0) / sh) * (BIG[n] || 1.04), w = sw * s, h = sh * s, e = 1.3, a = cv((w + e * 2) * d, (h + e * 2) * d), c = a.getContext('2d', { willReadFrequently: !!col }); c.imageSmoothingQuality = 'high';
  if (w0 < 1) { const r = .13, mid = (1 - 2 * r) * w0, L = .5 - r - mid / 2; for (const [u, t, v] of [[r, L + r, mid], [0, L, r], [1 - r, L + r + mid, r]]) c.drawImage(U, sx + (v === mid ? r + (1 - 2 * r - mid) / 2 : u) * sw, sy, v * sw, sh, (e + t * w) * d, e * d, v * w * d, h * d); }
  else c.drawImage(U, sx, sy, sw, sh, e * d, e * d, w * d, h * d); if (col) tint(c, a.width, a.height, col);
  const b = cv(a.width, a.height), z = b.getContext('2d'); for (let i = 0; i < 10; i++) z.drawImage(a, Math.cos(i * .6283) * .9 * d, Math.sin(i * .6283) * .9 * d); z.globalCompositeOperation = 'source-in'; z.fillStyle = 'rgba(255,252,240,.95)'; z.fillRect(0, 0, b.width, b.height); z.globalCompositeOperation = 'source-over'; z.drawImage(a, 0, 0);
  if (seen.size > 420) seen.clear(); seen.set(key, q = { cv: b, x: (x0 + x1) / 2 - w / 2 - e, y: STAND.has(n) ? 2 - h - e : (y0 + y1) / 2 - h / 2 - e, w: b.width / d, h: b.height / d, art: 1 }); return q;
}
const S1 = [0, 1, 0, -1], WING = [1, .84, .66, .84], SPIN = [1, .73, .25, .73];
/** 画稿是静止的，动作帧改成身姿起伏：[转, 横缩, 纵缩, 上下] */
export function gait(n, f = 0) {
  f &= 3; if (n === 'soldier' || n === 'man') return [S1[f] * .055, 1, 1, f & 1 ? -1.1 : 0]; if (n === 'rider') return [S1[f] * .075, 1, 1, [-2, 0, .6, 0][f]]; if (n === 'dove' || n === 'phoenix' || n === 'locust') return [0, 1, WING[f], 0]; if (n === 'coin') return [0, SPIN[f], 1, 0];
  if (n === 'treb') return [[-.13, -.05, .05, .1][f], 1, 1, 0]; if (n === 'cart' || n === 'tank') return [S1[f] * .012, 1, 1, f & 1 ? -.5 : 0]; return null;
}

export const hasArt = id => !!M?.[id];
/** 直接贴一件不分设色的画稿（火焰、爆炸、浪头）；h 高多少，(x,y) 是底边中点。没有画稿就返回 false */
export function paste(c, id, x, y, h, { a = 1, r = 0, sx = 1, sy = 1 } = {}) { const m = M?.[id]; if (!m || a <= .01) return !!m; const w = h * m[2] / m[3], g = c.globalAlpha; c.save(); c.globalAlpha = g * Math.min(1, a); c.translate(x, y); if (r) c.rotate(r); c.scale(sx, sy); c.imageSmoothingQuality = 'high'; c.drawImage(U, m[0], m[1], m[2], m[3], -w / 2, -h, w, h); c.restore(); return true; }

// —— 人物头像 ——
let F = null; const sheets = new Map(), N = 15, R = 10;
export const facesReady = json('./face/map.json').then(m => { if (!m) return; F = new Map(); m.forEach((id, i) => F.set(id, [i / (N * R) | 0, i % (N * R)])); });
/** 有没有这个人的画像 */
export const hasFace = id => !!F?.has(id);
const src = k => at(`./face/b/${k}.webp`), sheet = k => { let s = sheets.get(k); if (s) { sheets.delete(k); sheets.set(k, s); return s; } sheets.set(k, s = pull(src(k))); s.then(() => come('p' + k), () => sheets.delete(k)); if (sheets.size > 5) sheets.delete(sheets.keys().next().value); return s; };
/** 提前取来，免得对话框弹出时头像还空着 */
export const warm = id => { const f = F?.get(id); if (f) sheet(f[0]).catch(() => { }); };
/** 对话框里的画像：大图里的一格 */
export function faceHTML(id, name, mood) { const [k, i] = F.get(id), q = under(id); sheet(k).catch(() => { }); /* 大图还在路上：先垫着小图，哪张先到就先显示哪张 */ const w = q ? late('p' + k) && late(q.k) && `${late('p' + k)}${late(q.k)}` : late('p' + k); return `<i class="pt m-${mood || 'calm'}${w}" role="img" aria-label="${name}" style="background-image:url('${src(k)}')${q ? `,url('${q.u}')` : ''};background-size:${N}00% ${R}00%${q ? `,${q.s}` : ''};background-position:${(i % N / (N - 1) * 100).toFixed(3)}% ${(Math.floor(i / N) / (R - 1) * 100).toFixed(3)}%${q ? `,${q.p}` : ''}"></i>`; }
/** 地图上圆章用的画像：画布 240×288，脸落在中间偏上 */
export async function faceCanvas(id) { const [k, i] = F.get(id), im = await sheet(k), T = im.naturalWidth / N, c = cv(240, 288); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, i % N * T, Math.floor(i / N) * T, T, T, 8, 30, 224, 224); return c; }
