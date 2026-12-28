// 待放置：选好的君主先停在地图边上的这一栏，由用户拖到想要的州；也可以点选以后再点地图，或者自动放置
import { S, P, mapv, ownMap, paintMap, side, save, render, goto } from './sandbox.js';
import { maxF, call, addFac, inZone, mark, nm, put, seen, spot, touch } from './layout.js';
import { vshow } from './vlist.js'; import { $, esc, icon, fseal, sealChar, toast, topSheet, closeSheets, COLORS } from './ui.js';

let el = null, stage = null, arm = null, drag = null, muted = false;
const color = k => COLORS[(S.facs.length + Math.max(0, k)) % 18], face = p => sealChar(p.st, p.reg, p.n);
const open = () => S.phase === 'set' && S.mode === 'free';
/** 已点选、等着点地图落子的那一位 */
export const armed = () => open() && S.wait.includes(arm) ? arm : null;
const setArm = id => { arm = id; if (id) { S.selF = S.sel = null; if (topSheet()) closeSheets(); } draw(); paintMap(); side(); };
export const disarm = () => { if (!arm) return false; setArm(null); return true; };

// —— 进出名单 ——
export function toWait(id) {
  const p = P(id); if (!p) return false; if (S.facs.some(f => f.id === id)) { toast(`${p.n}已经在地图上了`); return false; } if (S.wait.includes(id)) { toast(`${p.n}已经在“待放置”里，拖到地图上就行`); return false; }
  if (S.facs.length + S.wait.length >= maxF()) { toast(`一局最多放 ${maxF()} 位君主`); return false; } mark(); S.wait.push(id); save(); render(); return true;
}
export function unwait(id) { if (!S.wait.includes(id)) return; mark(); S.wait = S.wait.filter(x => x !== id); if (arm === id) arm = null; save(); render(); }

// —— 落子 ——
/** 这个州为什么不能放；能放则返回空 */
function bar(i) { if (i < 0 || !inZone(i)) return '这里不在地图范围内'; const g = S.facs.find(f => f.at === i); return g ? `${nm(i)}是${call(g) || '别人'}的首都，请换一个州` : ''; }
export function place(id, i) {
  const no = bar(i); if (no) { toast(no); return false; } arm = null; if (!addFac(id, i)) { draw(); return false; }
  vshow('fl', S.facs.length - 1); $(`.fc[data-i="${S.facs.length - 1}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return true;
}
/** 放到各自的根据地附近；根据地不在图内的，找一处人多又离别人远的州 */
function auto(ids) {
  const L = ids.map(P).filter(Boolean), done = []; if (!L.length) return; mark(); for (const p of L) { if (S.facs.length >= maxF()) break; const i = spot(p); if (i < 0) break; put(p.id, i); done.push(p); }
  if (!done.length) { toast(S.facs.length >= maxF() ? `一局最多放 ${maxF()} 位君主` : '地图范围内已经没有空着的州'); return; } arm = null; if (done.length > 1) S.selF = null; touch();
  if (done.length > 1) { goto(480); toast(`已自动放置 ${done.length} 位君主${done.length < L.length ? `，还有 ${L.length - done.length} 位放不下` : ''}`); } else { const f = S.facs[S.facs.length - 1]; if (!seen(f)) mapv().go([f.at], 500); toast(`${done[0].n}从${nm(f.at)}起步`); }
}
/** 点选以后，指着某州时在提示里说明会怎样 */
export function armHint(i) { const p = P(armed()); if (!p) return ''; const no = bar(i); return `<span class="hv">${esc(no || `点一下，把${p.n}放在这里`)}</span>`; }

// —— 画 ——
export function draw() {
  if (!el || drag?.on) return; const L = open() ? S.wait.map(P).filter(Boolean) : []; if (!L.some(p => p.id === arm)) arm = null; stage.classList.toggle('arm', !!arm); el.hidden = !L.length; if (!L.length) { el.innerHTML = ''; fit(); return; } const a = P(arm), x = $('.wts', el)?.scrollLeft || 0, was = document.activeElement?.closest?.('#s-tray [data-wait]')?.dataset.wait;
  el.innerHTML = `<div class="wh"><h3>待放置<small>${L.length} 位</small></h3><p>${a ? `点地图上的州，放下${esc(a.n)}` : '拖到地图上放下'}</p>${a ? '<button data-a="disarm">取消</button>' : ''}<button data-a="autowait">${a || L.length < 2 ? '自动放置' : '全部自动放置'}</button></div><div class="wts">${L.map((p, k) => `<span class="wt${p.id === arm ? ' on' : ''}"><button data-wait="${esc(p.id)}" aria-pressed="${p.id === arm}" title="拖到地图上；也可以点一下，再点地图">${fseal(p.id, face(p), color(k))}<b>${esc(p.n)}</b></button><button class="rm" data-unwait="${esc(p.id)}" aria-label="不放${esc(p.n)}了" title="移除">${icon('x')}</button></span>`).join('')}</div>`;
  $('.wts', el).scrollLeft = x; if (was) [...el.querySelectorAll('[data-wait]')].find(b => b.dataset.wait === was)?.focus({ preventScroll: true }); fit();
}
/** 窄屏上这一栏停在图例说明上方 */
function fit() { const c = $('#s-cred', stage); stage.style.setProperty('--cred', (c?.offsetHeight || 0) + 'px'); }
/** 点选；已处置则返回真 */
export function clickTray(d) {
  if (d.wait) { if (!muted) setArm(arm === d.wait ? null : d.wait); return true; } if (d.unwait) { unwait(d.unwait); return true; }
  if (d.a === 'disarm') { disarm(); return true; } if (d.a === 'autowait') { auto(arm ? [arm] : S.wait.slice()); return true; } return false;
}

// —— 拖 ——
/** 正拿着一位君主：展开层暂时让开 */
export const placing = () => !!drag?.on;
/** 拖完松手时浏览器还会补一次点击，不算点选 */
const mute = () => { muted = true; setTimeout(() => { muted = false; }, 60); };
function move(e) {
  const g = drag; if (!g || e.pointerId !== g.pid) return; if (!g.on) {
    const dx = e.clientX - g.x, dy = e.clientY - g.y, w = $('.wts', el), r = el.getBoundingClientRect(); if (g.sc == null && Math.hypot(dx, dy) < 6) return;
    /* 手指在名单里横着划是翻名单，划出这一栏才算拿起来 */ if (e.pointerType === 'touch' && w.scrollWidth > w.clientWidth && (g.sc != null || Math.abs(dx) > Math.abs(dy) * 1.5) && e.clientY > r.top && e.clientY < r.bottom) { g.sc ??= w.scrollLeft; w.scrollLeft = g.sc - dx; return; }
    const p = P(g.id); g.on = true; g.chip.classList.add('off'); stage.classList.add('placing'); mapv().relabel(); const c = color(S.wait.indexOf(g.id));
    g.el = document.createElement('div'); g.el.className = 'wghost'; g.el.innerHTML = `${fseal(p.id, face(p), c)}<span></span>`; document.body.append(g.el);
  }
  const over = document.elementFromPoint(e.clientX, e.clientY)?.closest('#s-map'), i = g.i = over ? mapv().probe(e.clientX, e.clientY) : null, ok = i != null && i >= 0, own = ok ? ownMap()[i] : -1, no = ok ? bar(i) : '';
  mapv().setHot(ok && !no ? new Set([i]) : null); g.el.classList.toggle('no', !ok || !!no); $('span', g.el).textContent = no || (ok ? nm(i) + (own >= 0 ? `（现在属于${call(S.facs[own])}）` : '') : P(g.id).n); g.el.style.transform = `translate(${e.clientX}px,${e.clientY}px)`;
}
function stop(e, cancel) {
  const g = drag; if (!g || (e && e.pointerId !== g.pid)) return; drag = null; if (!g.on) { if (g.sc != null) mute(); return; } g.el.remove(); stage.classList.remove('placing'); mapv().relabel(); mapv().setHot(null); mute();
  if (!cancel && g.i != null) { if (g.i >= 0) place(g.id, g.i); else toast('这里不能放，请拖到地图范围内的陆地上'); } draw();
}
export function mountTray(st) {
  stage = st; el = $('#s-tray', st); new ResizeObserver(fit).observe(st);
  el.addEventListener('pointerdown', e => { const b = e.target.closest('[data-wait]'); if (!b || e.button > 0 || drag) return; drag = { id: b.dataset.wait, chip: b.parentNode, pid: e.pointerId, x: e.clientX, y: e.clientY, on: false, i: null }; });
  addEventListener('pointermove', move); addEventListener('pointerup', e => { move(e); stop(e); }); addEventListener('pointercancel', e => stop(e, true));
  addEventListener('keydown', e => { if (e.key !== 'Escape' || !drag?.on) return; e.preventDefault(); e.stopImmediatePropagation(); stop(null, true); }, true);
}
