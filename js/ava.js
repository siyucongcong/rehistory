// 名单里的人物头像：im/face/n/ 下每张 200 人的小图（20 列 10 行，同一地区、年代相近的人在一起），底色和边框用本方颜色，国号做成角标。没有画像的人仍用方块字
import { KEY, HOT } from '../im/face/hot.js';
import { get } from './net.js';
let F = null; const N = 20, R = 10;
/** 人物→[张, 格]，随资料一起载入；取不到就都用方块字 */
let mj = null; /** 头像在哪张大图的哪一格；没取到就不用头像，不耽误开局 */
export const faceMap = () => mj ??= get(new URL('../im/face/map.json', import.meta.url).href).catch(() => null);
export const loadAva = () => faceMap().then(m => { if (!m) return; F = new Map(); m.forEach((id, i) => F.set(id, [i / (N * R) | 0, i % (N * R)])); HOT.slice(0, N * R).forEach((id, i) => F.has(id) && F.set(id, [KEY, i])); }).catch(() => { });
export const hasAva = id => !!F?.has(id);
// —— 淡入：图还没到的头像先透明（类名 w），到了给它那张图加一条样式，凡用到这张图的一起渐显；已经到过的直接显示 ——
const seen = new Set(); let css = null;
/** 某张图还没到时给元素加的类名；到过就是空的 */
export const late = key => seen.has(key) ? '' : ` w w-${key}`;
/** 某张图到了 */
export const come = key => { if (seen.has(key)) return; seen.add(key); if (!css) document.head.append(css = document.createElement('style')); css.sheet.insertRule(`.w-${key} { --o: 1; }`); };
/* 头像真正显示出来时才去取图：元素一露面就会触发 avw 这个空动画 */
document.addEventListener('animationstart', e => { if (e.animationName === 'avw') load(e.target.dataset.s); }, true);
const SH = new Map(), load = k => { let o = SH.get(k); if (!o) { SH.set(k, o = { im: new Image(), ok: false, t: -1e9, w: new Set() }); o.im.onload = () => o.im.decode().catch(() => { }).then(() => { o.ok = true; if (o.w.size) o.t = performance.now(); come(k); for (const f of o.w) f(); o.w.clear(); }); o.im.onerror = () => o.w.clear(); o.im.src = new URL(`../im/face/n/${k}.webp`, import.meta.url).href; } return o; };
const bg = id => { const [k, i] = F.get(id); return `--im:url('${new URL(`../im/face/n/${k}.webp`, import.meta.url).href}');--ip:${(i % N / (N - 1) * 100).toFixed(3)}% ${((i / N | 0) / (R - 1) * 100).toFixed(3)}%`; }, wt = id => { const k = F.get(id)[0], c = late(k); return c && `${c}" data-s="${k}`; };
/** 头像；badge 为角标的 HTML（国号小印），可不给 */
export const ava = (id, color, cls = '', badge = '') => `<i class="ava ${cls}" style="--c:${color}"><i class="avi${wt(id)}" style="${bg(id)}"></i>${badge}</i>`;
/** 人名前的小头像，边框颜色表示身份；没有画像则为原来的小色块 */
export const dot = (id, color) => hasAva(id) ? `<i class="avd${wt(id)}" style="--c:${color};${bg(id)}"></i>` : `<i style="background:${color}"></i>`;
// —— 给画布用的单个头像：整张小图交给后台解码，只裁出要用的那几格存着；主线程不解码大图，用过的整张过几秒就放掉 ——
const TILE = new Map(), BIG = new Map(), Q = new Map(), T = 96; let busy = 0; const wait = [];
/** 把图取来交给后台解码；同时最多解两张，免得和画面抢 */
export const bitmap = (url, ...cut) => new Promise((ok, no) => { wait.push(() => fetch(url).then(r => { if (!r.ok) throw new Error(url); return r.blob(); }).then(b => createImageBitmap(b, ...cut)).catch(() => new Promise((y, n) => { const im = new Image(); im.onload = () => createImageBitmap(im, ...cut).then(y, n); im.onerror = n; im.src = url; })).then(ok, no).finally(() => { busy--; next(); })); next(); });
const next = () => { while (busy < 2 && wait.length) { busy++; wait.shift()(); } };
const cutAll = (k, o) => { const L = Q.get(k), z = o.im.width / N; if (!L) return; Q.delete(k); const F1 = new Set(); for (const [id, i, f] of L) { if (!TILE.has(id)) { const c = document.createElement('canvas'); c.width = c.height = T; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(o.im, i % N * z, (i / N | 0) * z, z, z, 0, 0, T, T); c.t = performance.now(); if (TILE.size > 900) TILE.delete(TILE.keys().next().value); TILE.set(id, c); } if (f) F1.add(f); } for (const f of F1) f(); clearTimeout(o.z); o.z = setTimeout(() => { BIG.delete(k); o.im.close?.(); }, 6000); };
/** 给地图画布用：[小图, 左, 上, 边长]；小图还没到就先返回 null，到了调一次 then */
export const avaPic = (id, then) => {
  if (!hasAva(id)) return null; const t = TILE.get(id); if (t) return [t, 0, 0, T]; const [k, i] = F.get(id); let L = Q.get(k); if (!L) Q.set(k, L = []); if (!L.some(q => q[0] === id && q[2] === then)) L.push([id, i, then]);
  let o = BIG.get(k); if (!o) { BIG.set(k, o = {}); bitmap(new URL(`../im/face/n/${k}.webp`, import.meta.url).href).then(im => { o.im = im; cutAll(k, o); }, () => { BIG.delete(k); Q.delete(k); }); } else if (o.im && !o.p) { o.p = 1; queueMicrotask(() => { o.p = 0; if (BIG.get(k) === o) cutAll(k, o); }); } return null;
};
/** 这张小图到了以后淡入到几成：0–1 */
export const avaIn = id => { const t = TILE.get(id); return t ? Math.min(1, Math.max(0, (performance.now() - t.t) / FADE)) : 1; };
export const FADE = 380;
