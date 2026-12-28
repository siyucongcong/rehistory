// 名单里的人物头像：im/face/n/ 下每张 200 人的小图（20 列 10 行，同一地区、年代相近的人在一起），底色和边框用本方颜色，国号做成角标。没有画像的人仍用方块字
let F = null; const N = 20, R = 10;
/** 人物→[张, 格]，随资料一起载入；取不到就都用方块字 */
export const loadAva = () => fetch(new URL('../im/face/map.json', import.meta.url)).then(r => r.ok ? r.json() : null).then(m => { if (!m) return; F = new Map(); m.forEach((id, i) => F.set(id, [i / (N * R) | 0, i % (N * R)])); }).catch(() => { });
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
/** 对话框大图没到时垫在底下的小图：{k 图号, u 地址, p 位置, s 尺寸} */
export const under = id => { if (!hasAva(id)) return null; const [k, i] = F.get(id); load(k); return { k, u: new URL(`../im/face/n/${k}.webp`, import.meta.url).href, p: `${(i % N / (N - 1) * 100).toFixed(3)}% ${((i / N | 0) / (R - 1) * 100).toFixed(3)}%`, s: `${N}00% ${R}00%` }; };
/** 给地图画布用：[小图, 左, 上, 边长]；小图还没到就先返回 null，到了调一次 then */
export const avaPic = (id, then) => { if (!hasAva(id)) return null; const [k, i] = F.get(id), o = load(k); if (!o.ok) { o.w.add(then); return null; } const z = o.im.naturalWidth / N; return [o.im, i % N * z, (i / N | 0) * z, z]; };
/** 这张小图到了以后淡入到几成：0–1；画之前就已经到了的是 1 */
export const avaIn = id => { const o = hasAva(id) && SH.get(F.get(id)[0]); return !o || !o.ok ? 1 : Math.min(1, Math.max(0, (performance.now() - o.t) / FADE)); };
export const FADE = 380;
