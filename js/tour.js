// 新手引导：第一次进沙盘时带着玩一局，边做边学。每一步只圈出要点的地方，说一句话；随时能跳过，之后可以从地图右上角的问号或使用说明里重新打开
// 走到哪一步全由沙盘眼下的状态推出来（人放好没有、开没开始、有没有结局），不拦着用户做别的事
import { S, P, readCode, mapv, save, side, render } from './sandbox.js';
import { shot, recall, defTeam } from './layout.js';
import { W } from './world.js';
import { ava, hasAva } from './ava.js';
import { $, $$, store, sheet, topSheet, closeSheets, calm, COLORS, icon } from './ui.js';

/** 第一局：秦始皇、成吉思汗已经就位，第三位由用户自己挑、自己放。to 是小手示范时可以落的几处 */
const FIRST = { n: '第一局', q: '秦始皇、成吉思汗，再加上你请来的君主，谁能统一中国？', y: 2026, th: 'cn', f: [['qin_shihuang', 'cn.gz', ['cn.cd', 'cn.ly']], ['genghis_khan', 'cn.dt', ['cn.ty', 'cn.zs']]], to: ['cn.py2', 'cn.jx', 'cn.jy', 'cn.lu', 'cn.hz2', 'cn._dh'] };
/** 领路的人：诸葛亮 */
const GUIDE = 'zhuge_liang';

/** 回顾历史的地图；首页也有一个叫 h-map 的东西，所以带上外层 */
const PMAP = '#v-sand #h-map';

const TX = {
  add: ['点“添加君主”，请一位你喜欢的人来争天下。', ''], pick: ['挑一位，点一下就选好了。', '一万多位人物，也可以搜名字。'],
  put: ['把{0}拖到地图上，放哪里都行。', '起家的地方不同，结局也会不同。'],
  go: ['人都到齐了，点这里开始推演。', ''], case: ['这一局已经摆好了，点这里开始。', ''], sync: ['换君主、改领地都可以。改好以后点这里，看历史会怎么走。', ''],
  speed: ['想快一点或慢一点，点这里切换速度。', '每件事都会在地图上演出来。'],
  hint: ['不想等，可以直接看结局；想换人换地，也可以返回布局重新编排。', ''],
  end: ['想看不一样的结局，可以回去调整布局，换人、换地方再推一次。', ''],
  drag: ['左右拖动这把尺子，地图会变成那一年的真实疆域。', ''], replay: ['点这里，历史就会一年一年自己演下去。', ''], edit: ['看到想改写的一年，就停下来点这里。', '换掉君主，历史会走上另一条路。'],
};

let hooks = {}, now = null, el = null, ring = null, hand = null, veil = null, raf = 0, cased = false, old = false, late = 0;
const flags = () => store.get('tour', {}), flag = (k, v) => store.set('tour', { ...flags(), [k]: v });
const seen = e => e && e.getClientRects().length > 0, shown = s => $$(s).find(seen) || null;

// —— 什么时候出现 ——
/** 开始载入沙盘之前调一次；h：{open(k) 打开沙盘的某一种玩法, ask() 手上有没推完的一局时先问一声} */
export function tourSetup(h) {
  if (!$('#tr-css')) document.head.insertAdjacentHTML('beforeend', `<link id="tr-css" rel="stylesheet" href="${new URL('../css/tour.css', import.meta.url).href}">`);
  hooks = h; old = store.get('sand') != null && !store.get('tour');
  document.addEventListener('click', e => { const b = e.target.closest?.('[data-tour]'); if (b) again(b.dataset.tour); });
}
/** 从主页等处直接打开了某一局：不换掉它，只提示怎么开始 */
export const tourCase = () => { cased = true; };
/** 切到某一种玩法时调；第一次来就开始引导 */
export function tourIn(k) {
  help(); clearTimeout(late); const from = cased; cased = false; if (now && now.k !== k) finish(); if (now || old) return; const f = flags()[k]; if (f === 1) return;
  late = setTimeout(() => { if (!seen($(k === 'free' ? '#s-map' : PMAP))) return; if (k === 'past') begin('past'); else if (f === 'on' || from || S.sync || S.mode === 'war' || S.run) begin('free'); else welcome(); }, 700);
}
/** 从问号或使用说明重新打开 */
async function again(k) { if (!await hooks.ask()) return; closeSheets(); finish(); clearTimeout(late); hooks.open(k); clearTimeout(late); if (k === 'past') begin('past'); else first(true); }
/** 地图右上角加一个问号 */
function help() { for (const [m, k] of [['#s-map', 'free'], [PMAP, 'past']]) { const z = $(m)?.closest('.stage')?.querySelector('.zoom'); if (z && !$('[data-tour]', z)) z.insertAdjacentHTML('beforeend', `<button data-tour="${k}" aria-label="新手引导" title="新手引导"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.6 9.2a3.5 3.5 0 1 1 5.2 3.1c-1.2.7-1.8 1.3-1.8 2.7M12 18.6h.01"/></svg></button>`); } }

function welcome() {
  const face = (id, i) => hasAva(id) ? ava(id, COLORS[i], 'lg') : '', d = sheet(`<div class="tr-f">${face('qin_shihuang', 0)}${face('genghis_khan', 1)}<i class="tr-q" aria-hidden="true">?</i></div><h2>欢迎来到重绘历史</h2><p>秦始皇和成吉思汗正在争天下。你来请一位君主加入，看看谁能统一中国。</p><div class="acts"><button class="pri" data-y autofocus>跟着玩一局</button><button data-n>我自己来</button></div><p class="mut">很快就能看到结局，随时可以跳过。</p>`, { cls: 'ask tr-w', label: '欢迎来到重绘历史', modal: true });
  let yes = false; d.addEventListener('click', e => { if (e.target.closest('[data-y]')) yes = true; if (e.target.closest('[data-y],[data-n]')) d.close(); }); d.addEventListener('close', () => yes ? first() : flag('free', 1));
}
/** 布置第一局；back 为真时记下原来的布局，引导结束后可以换回去 */
function first(back) {
  const was = back ? store.get('sand') : null, z = back && S.mode === 'free' && !S.sync && S.facs.length ? shot(true) : null, used = new Set(FIRST.f.map(f => f[0]));
  const f = FIRST.f.map(([id, at, ex]) => { const tm = defTeam(id, used); tm.forEach(t => used.add(t)); return [id, at, ex, 0, tm]; }), t = JSON.stringify({ v: 2, g: W.p.length, y: FIRST.y, th: FIRST.th, n: FIRST.n, q: FIRST.q, f, s: (Math.random() * 1e9) >>> 0 });
  S.lead = null; if (!readCode('QSSP' + btoa(String.fromCharCode(...new TextEncoder().encode(t))))) return; S.wait = []; save(); render(); recall(z); begin('free', { was, first: true });
}

// —— 一步一步 ——
function begin(k, o = {}) { finish(true); now = { k, i: 0, key: '', ...o }; flag(k, 'on'); build(); raf = requestAnimationFrame(loop); }
/** 收起；silent 只是换一段引导，不记成看过 */
function finish(silent) { if (!now) return; hold(false); const n = now; now = null; cancelAnimationFrame(raf); n.off?.(); n.hand?.cancel(); for (const e of [el, ring, hand, veil]) e.remove(); if (!silent) flag(n.k, 1); }
/** 重看引导的人，走之前把原来的布局换回来 */
function home() { const w = now?.was; finish(); if (w) { S.lead = null; readCode(w); } }

/** 眼下该做哪一步：{key, t 圈住的东西, text, btn 自带的按钮, n 第几步, dim 其余调暗, drag} */
function step() {
  if (now.k === 'past') {
    if (now.down || performance.now() < now.rest) return null; const L = [['drag', shown('#h-ru')], ['replay', shown('#h-ctl [data-a=replay]')], ['edit', shown('#h-ctl [data-a=edit]')]][now.i]; if (!L) return null;
    return { key: L[0], t: L[1], n: now.i, of: 3, btn: L[0] === 'edit' ? [['ok', '知道了']] : [] };
  }
  const of = now.first ? 5 : 2, k = now.first ? 3 : 0;
  if (S.run?.done) { now.ended = true; if (S.play || S.view != null) return null; return { key: 'end', t: shown('#s-end') || shown('#s-ctl'), weak: true, btn: [['past', '看真实的历史'], now.was ? ['back', '回到原来的布局'] : ['ok', '知道了']] }; }
  if (now.ended) { if (now.was && S.run) now.ended = false; else { finish(); return null; } }
  if (S.run) return running(k + 1, of);
  /* 看过那条提醒又回来调整布局，就是学会了 */ if (now.told) { finish(); return null; }
  now.sp = null; if (S.title === FIRST.n + '（已修改）') { S.title = FIRST.n; save(); side(); }
  if (now.first) {
    const w = P(S.wait[0]); if (w || S.facs.length > 2) { if (!now.added) { now.added = true; if (picking()) setTimeout(() => { if (now && picking()) closeSheets(); }, 450); } } else if (S.facs.length < 2) now.added = false;
    if (!now.added) return picking() ? { key: 'pick', t: $('#pk-l', topSheet()), n: 1, of, sheet: true, hole: topSheet().getBoundingClientRect() } : { key: 'add', t: shown('#s-body [data-a=add]'), n: 0, of, mid: true };
    if (w) return { key: 'put', t: shown('#s-tray [data-wait]')?.parentNode, n: 2, of, drag: true, v: w.n, hole: free() };
  }
  return S.facs.length < 2 || S.zonePick ? null : { key: S.sync ? 'sync' : now.first ? 'go' : 'case', t: shown('#s-foot [data-a=go]'), n: k, of: S.sync ? 1 : of, btn: S.sync ? [['ok', '知道了']] : [] };
}
/** 地图上没被左栏盖住的那一块：拖人的时候要整块亮着 */
const free = () => { const st = $('#s-map').closest('.stage'), r = st.getBoundingClientRect(), a = $('.side')?.getBoundingClientRect(), x = innerWidth > 1099 && a ? Math.max(r.left, a.right + 6) : r.left; return { left: x, top: r.top, right: r.right, bottom: r.bottom }; };
/** 教换速度的时候先停一停，换完接着演 */
const hold = on => { if (!!now.held === on) return; if (!on || S.play) { now.held = on; if (S.run && !S.run.done && !!S.play === on) $('#s-ctl [data-a=play]')?.click(); } };
/** 正开着挑人的那一层 */
const picking = () => !!topSheet()?.matches('.pick') && !!$('#pk-l', topSheet());
/** 推演当中：先看两秒，再教换速度；换过以后隔一会儿，轻轻提一句可以直接看结局、可以回去改布局，自己会消失 */
function running(n, of) {
  const t = performance.now(); if (now.sp == null) { now.sp = S.sp; now.t0 = t + 2000; now.told = false; } if (t < now.t0) return null;
  if (!now.fast) { if (S.sp === now.sp) { hold(true); return { key: 'speed', t: shown('#s-ctl [data-a=speed]'), n, of }; } hold(false); now.fast = true; now.t0 = t + 2500; return null; }
  if (!now.told) { now.told = true; now.t1 = t + 12000; } return now.hush || t > now.t1 ? null : { key: 'hint', t: shown('#s-ctl'), weak: true, btn: [['reset', '返回布局'], ['hush', '知道了']] };
}
/** 回顾历史没有对外的状态，靠看页面上的变化和点击来判断做完没有 */
function watchPast() {
  const root = $(PMAP).closest('.sand'), yr = () => $('#h-tl').getAttribute('aria-valuenow'); let y0 = yr(), t0 = 0, down = false;
  const next = i => { if (now?.k === 'past' && now.i === i) now.i++; }, rest = ms => { now.rest = performance.now() + ms; }, d = e => { down = true; if (e.target.closest?.('#h-ru')) now.down = true; }, u = () => { down = now.down = false; }, c = e => { const a = e.target.closest?.('[data-a]')?.dataset.a; if (a === 'replay') { if (now.i < 2) { now.i = 1; clearTimeout(t0); rest(6000); t0 = setTimeout(() => next(1), 5000); } } else if (a === 'edit') { finish(); begin('free'); } };
  const iv = setInterval(() => { if (now.i === 0 && !down && yr() !== y0) { rest(2500); next(0); } }, 350); root.addEventListener('click', c, true); addEventListener('pointerdown', d, true); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, u, true);
  return () => { clearInterval(iv); clearTimeout(t0); root.removeEventListener('click', c, true); removeEventListener('pointerdown', d, true); for (const k of ['pointerup', 'pointercancel']) removeEventListener(k, u, true); };
}

// —— 画 ——
function build() {
  const mk = (c, h = '') => { const e = document.createElement('div'); e.className = c; e.innerHTML = h; e.hidden = true; document.body.append(e); return e; };
  veil = mk('tr-veil'); veil.addEventListener('click', () => { el.classList.remove('nudge'); el.offsetWidth; el.classList.add('nudge'); }); ring = mk('tr-ring'); hand = mk('tr-hand', '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M11 27c-2-3-5-6-6-9-.6-1.800 1.600-3 3-1.600l2 2.200V6.500a2.200 2.200 0 0 1 4.400 0V14c3-.4 9 1 10.600 2.600C26 18 25 24 23 27z"/></svg>'); ring.setAttribute('aria-hidden', 'true'); hand.setAttribute('aria-hidden', 'true');
  el = mk('tr-b', `${hasAva(GUIDE) ? ava(GUIDE, '#23785a') : ''}<div class="tr-c"><div aria-live="polite"><p class="tr-t"></p><p class="tr-s"></p></div><div class="tr-a"></div><footer><span class="tr-d" role="img"></span><button data-tr="skip">跳过引导</button></footer></div>`); el.setAttribute('role', 'region'); el.setAttribute('aria-label', '新手引导');
  el.addEventListener('click', e => { const a = e.target.closest('[data-tr]')?.dataset.tr; if (!a) return; if (a === 'hush') now.hush = true; else if (a === 'reset') /* 手机上这个按钮收在另一页里，所以气泡上也放一个 */ $('#s-body [data-a=reset]')?.click(); else if (a === 'past') { home(); hooks.open('past'); } else if (a === 'back') home(); else if (a === 'skip' && now.was) home(); else finish(); });
  if (now.k === 'past') now.off = watchPast();
}
const hide = () => { el.hidden = ring.hidden = hand.hidden = veil.hidden = true; now.hand?.cancel(); now.hand = null; now.side = ''; };
function loop() {
  if (!now) return; raf = requestAnimationFrame(loop); const s = step(); if (!now) return;
  /* 开着别的面板、正拖着人、离开了沙盘，都先让开 */ if (!s || !s.t || document.hidden || !s.sheet && (topSheet() || $('dialog[open]')) || $('.wghost') || !seen($(now.k === 'free' ? '#s-map' : PMAP))) { hide(); return; }
  /* 手机上挑人的那一层是盖住整页的对话框，气泡要放进去才看得见、点得到 */ const home = s.sheet && topSheet()?.tagName === 'DIALOG' ? topSheet() : document.body; if (el.parentNode !== home) home.append(ring, el);
  if (s.key + (s.v || '') !== now.key) {
    now.key = s.key + (s.v || ''); const [a, b] = TX[s.key]; $('.tr-t', el).textContent = a.replace('{0}', s.v || ''); el.classList.toggle('weak', !!s.weak); ring.classList.toggle('off', !!s.weak || home !== document.body); $('.tr-s', el).textContent = b; $('.tr-s', el).hidden = !b; const B = s.btn || []; $('.tr-a', el).hidden = !B.length; $('.tr-a', el).innerHTML = B.map(([k, t]) => `<button data-tr="${k}">${t}</button>`).join(''); $('footer', el).hidden = !!s.weak;
    const d = $('.tr-d', el); d.innerHTML = Array.from({ length: s.of }, (_, i) => `<i${i === s.n ? ' class="on"' : ''}></i>`).join(''); d.style.visibility = s.of > 1 ? '' : 'hidden'; d.setAttribute('aria-label', `第${s.n + 1}步，共${s.of}步`); now.side = ''; el.classList.remove('in'); el.offsetWidth; el.classList.add('in'); if (!s.sheet) s.t.scrollIntoView({ block: s.mid ? 'center' : 'nearest', inline: s.key === 'speed' ? 'center' : 'nearest' });
  }
  const r = s.t.getBoundingClientRect(), p = 5; ring.hidden = el.hidden = false; Object.assign(ring.style, { transform: `translate(${r.left - p}px,${r.top - p}px)`, width: r.width + p * 2 + 'px', height: r.height + p * 2 + 'px' }); cover(s, r, p); seat(r); if (s.drag) point(r); else if (now.hand) { now.hand.cancel(); now.hand = null; hand.hidden = true; }
}
/** 蒙层：整页压暗，只留要操作的地方亮着、点得到。弱提示不压暗；手机上挑人那一层占满整页，也不用压 */
function cover(s, r, p) {
  veil.hidden = !!s.weak || el.parentNode !== document.body; if (veil.hidden) return; const q = s.hole || { left: r.left - p, top: r.top - p, right: r.right + p, bottom: r.bottom + p }, X = innerWidth, Y = innerHeight, a = Math.max(0, q.left), b = Math.max(0, q.top), c = Math.min(X, q.right), d = Math.min(Y, q.bottom), k = Math.min(12, (c - a) / 2, (d - b) / 2);
  const f = `path(evenodd,"M0 0H${X}V${Y}H0Z${c > a && d > b ? `M${a + k} ${b}H${c - k}Q${c} ${b} ${c} ${b + k}V${d - k}Q${c} ${d} ${c - k} ${d}H${a + k}Q${a} ${d} ${a} ${d - k}V${b + k}Q${a} ${b} ${a + k} ${b}Z` : ''}")`; if (f !== veil._f) veil.style.clipPath = veil._f = f;
}
/** 气泡放在圈住的东西旁边：四个方向里挑挡住东西最少的；定下来以后不来回跳 */
function seat(r) {
  const w = el.offsetWidth, h = el.offsetHeight, g = 14, m = 8, X = innerWidth, Y = innerHeight, cx = r.left + r.width / 2, cy = r.top + r.height / 2, cl = (v, a, b) => Math.max(a, Math.min(b, v)), at = { b: [cx - w / 2, r.bottom + g], t: [cx - w / 2, r.top - g - h], r: [r.right + g, cy - h / 2], l: [r.left - g - w, cy - h / 2], ...(X < 700 && now.key === 'end' ? { n: [X / 2 - w / 2, ($('#s-map').getBoundingClientRect().top || 0) + m] } : {}), /* 手机上挑人：停在最下面，不挡搜索框 */ ...(el.parentNode !== document.body ? { n: [X / 2 - w / 2, Y - h - m] } : {}) };
  if (el.parentNode !== document.body) for (const k in at) k === 'n' || delete at[k];
  const A = [[r, 40], ...$$('.dock, .sheet .find').filter(seen).map(e => [e.getBoundingClientRect(), 12]), ...$$('.imd.on, .tray, #s-end, .cap').filter(seen).map(e => [e.getBoundingClientRect(), 1]), ...$$('.stage').filter(seen).map(e => [e.getBoundingClientRect(), .25])], cost = k => { const x = cl(at[k][0], m, X - w - m), y = cl(at[k][1], m, Y - h - m); let c = 0; for (const [q, v] of A) c += v * Math.max(0, Math.min(x + w, q.right) - Math.max(x, q.left)) * Math.max(0, Math.min(y + h, q.bottom) - Math.max(y, q.top)); return [c, x, y]; };
  let k = now.side, best = k ? cost(k) : null; if (k && !at[k]) k = '', best = null; for (const j of Object.keys(at)) { const c = cost(j); if (!best || c[0] < best[0] - (now.side ? w * h * .3 : 1)) { best = c; k = j; } } now.side = k; const [, x, y] = best; el.dataset.side = k; el.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`; el.style.setProperty('--ax', cl(k === 'b' || k === 't' ? cx - x : cy - y, 22, (k === 'b' || k === 't' ? w : h) - 22) + 'px');
}
/** 小手从头像划到地图上，示范怎么拖 */
function point(r) {
  const m = mapv(), b = $('#s-map').getBoundingClientRect(); if (now.hand || !m.scene || calm.matches) return;
  /* 手机上待放置那一栏会盖住南方，挑一处看得见的 */ const to = FIRST.to.map(a => m.scr(W.by.get(a))).map(([x, y]) => [b.left + x, b.top + y]).find(q => document.elementFromPoint(...q)?.closest('#s-map')); if (!to) return; const x0 = r.left + 26, y0 = r.top + r.height / 2, [x1, y1] = to;
  hand.hidden = false; const t = (x, y, s = 1) => `translate(${x}px,${y}px) scale(${s})`; now.hand = hand.animate([{ transform: t(x0, y0, 1.15), opacity: 0 }, { transform: t(x0, y0), opacity: 1, offset: .15 }, { transform: t(x0, y0), opacity: 1, offset: .25, easing: 'cubic-bezier(.4,0,.2,1)' }, { transform: t(x1, y1), opacity: 1, offset: .72 }, { transform: t(x1, y1, 1.15), opacity: 0, offset: .92 }, { transform: t(x1, y1), opacity: 0 }], { duration: 2400 }); now.hand.onfinish = () => { if (now) now.hand = null; };
}
