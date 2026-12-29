// 主页：主视觉、回顾历史、自由编排、档案馆。不依赖人物与地图数据，先于其余部分运行
const $ = (s, r = document) => r.querySelector(s), root = $('#v-home'), calm = matchMedia('(prefers-reduced-motion: reduce)'), how = () => calm.matches ? 'auto' : 'smooth';
const ICON = { pause: 'M7 5h3.6v14H7zM13.4 5H17v14h-3.6z', play: 'M7.5 4.5v15l12-7.5z' };

// —— 首屏录像：真实沙盘从开局一路推演 ——
const art = $('.hm-art', root), cap = $('.hm-cap', root), btn = $('button', cap), slim = matchMedia('(max-width:799px)'), v = document.createElement('video');
/** [第几秒, 哪一年]；电脑版和手机版录的是同一局 */
const YEARS = [[0, 1280], [2.533, 1281], [4.133, 1282], [5.733, 1283], [7.333, 1284], [8.933, 1285], [10.533, 1286], [12.133, 1287], [13.733, 1288], [15.333, 1289], [16.933, 1290], [18.533, 1291], [20.133, 1292], [21.733, 1293]];
let got = '', url = '', stop = calm.matches || !!navigator.connection?.saveData, seen = true, here = /^#?(home)?$/.test(location.hash); /* 直接打开别的页面时不取录像 */
Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'auto', tabIndex: -1, disablePictureInPicture: true }); for (const k of ['muted', 'playsinline']) v.setAttribute(k, ''); v.setAttribute('aria-hidden', 'true'); art.append(v);
const knob = () => { btn.innerHTML = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${stop ? ICON.play : ICON.pause}" fill="currentColor"/></svg>`; btn.setAttribute('aria-pressed', stop); btn.setAttribute('aria-label', stop ? '播放画面' : '暂停画面'); };
/** 整段取回再放，循环才不断；取不到就直接交给播放器 */
let job, cut = null, held = false, part = { f: '', L: [], n: 0 }; function load() { if (held) return; const f = `film/hero${slim.matches ? '_m' : ''}.mp4`; return got === f ? job : job = take(got = f); }
async function take(f) {
  let u = f; const c = cut = new AbortController(); if (part.f !== f) part = { f, L: [], n: 0 }; const P = part; try { const r = await fetch(f, { signal: c.signal, priority: 'low', headers: P.n ? { Range: `bytes=${P.n}-` } : {} }); if (!r.ok) throw new Error(r.status); if (P.n && r.status !== 206) { P.L = []; P.n = 0; } for (const rd = r.body.getReader(); ;) { const { done, value } = await rd.read(); if (done) break; P.L.push(value); P.n += value.length; } u = URL.createObjectURL(new Blob(P.L, { type: 'video/mp4' })); part = { f: '', L: [], n: 0 }; } catch (e) { if (c.signal.aborted) { if (got === f && cut === c) got = ''; return; } console.warn('影片改为直接播放', e?.message); } if (cut === c) cut = null;
  if (got !== f) { if (u !== f) URL.revokeObjectURL(u); return; } if (url.startsWith('blob:')) URL.revokeObjectURL(url); art.classList.remove('on'); v.src = url = u; sync(); }
function sync() { if (here && seen && !stop && !document.hidden) { if (!got) load(); else if (url && v.paused) v.play().catch(e => { if (e.name === 'NotAllowedError') { stop = true; knob(); } }); } else if (!v.paused) v.pause(); }
v.addEventListener('playing', () => art.classList.add('on')); v.addEventListener('timeupdate', () => { let y = YEARS[0][1]; for (const [t, n] of YEARS) if (t <= v.currentTime + .05) y = n; const b = $('b', cap), s = `${y}年`; if (b.textContent !== s) b.textContent = s; });
btn.addEventListener('click', () => { stop = !stop; knob(); sync(); }); document.addEventListener('visibilitychange', sync); slim.addEventListener('change', () => { if (got) load(); }); calm.addEventListener('change', () => { if (calm.matches) { stop = true; knob(); sync(); } }); new IntersectionObserver(E => { seen = E.at(-1).isIntersecting; sync(); }).observe(art); knob();

/** 首屏的画面和录像已经到手（或取不到），这时才轮到人物和地图数据 */
export const settled = $('img', art).decode().catch(() => 0).then(() => { root.classList.add('on'); if (here && !stop) return load(); });
root.addEventListener('click', e => { if (e.target.closest('[data-h=past]')) $('#h-past').scrollIntoView({ behavior: how() }); });
/** 进出主页；已经在主页又点了首页，就回到顶部 */
export function homeShow(on, top) { here = on; pics(on); if (!on) cut?.abort(); sync(); if (top) root.scrollTo({ top: 0, behavior: how() }); }
/** 取人物和地图时录像先让路，取完再从断开的地方接着取 */
export function hold(v) { held = v; if (v) cut?.abort(); else sync(); }
/** 离开主页时，还没下完的图先停下，把网速让给沙盘；回来再接着取 */
function pics(on) { for (const m of root.querySelectorAll('img')) if (on) { if (m.dataset.s) { m.src = m.dataset.s; delete m.dataset.s; } } else if (!m.complete && !m.dataset.s && !m.closest('picture')) { m.dataset.s = m.getAttribute('src'); m.removeAttribute('src'); } }
