// 长列表：只把看得见的一段（和上下各一屏左右）写进页面，其余留着高度占位。人物、制度、各国、时间轴、大事记共用

const scroller = e => { for (let p = e; p && p !== document.body && p !== document.documentElement; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY)) return p; return null; };

/** 一组占位的格子。每格 {el, html(), h 量过的高, est() 估的高}；进出视野附近时写入、撤下 */
export class Slots {
  /** o: {margin 提前量, change(挪了多少) 有格子写入之后, on(el) 写入后, off(el) 撤下前, last 末尾几格常在, key() 高度作废的依据} */
  constructor(box, o = {}) {
    this.box = box; this.o = { margin: 900, last: 0, ...o }; this.L = []; this.M = new Map(); this.k = ''; this.root = scroller(box); box.style.overflowAnchor = 'none';
    const f = L => { if (!box.isConnected) return this.stop(); const gone = !box.getClientRects().length, up = [], dn = [...(this.late || [])]; this.late = null; for (const e of L) { const s = this.M.get(e.target); if (s) (e.isIntersecting ? up : dn).push(s); } if (gone) { /* 整块收起来了：照样撤下，展开时再写 */ this.stale = true; for (const s of dn) this.down(s); return; } this.swap(up, dn.filter(s => !up.includes(s))); }, m = { rootMargin: `${this.o.margin}px 0px` };
    try { this.io = new IntersectionObserver(f, { root: this.root || document, ...m }); } catch { this.io = new IntersectionObserver(f, { root: this.root, ...m }); }
    /* 拖得飞快时等不及上面的通知，滚动当下就补写 */ this.sc = () => this.box.isConnected ? this.now() : this.stop(); (this.root || document).addEventListener('scroll', this.sc, { passive: true }); this.ro = new ResizeObserver(() => this.fit()); this.ro.observe(box); this.mo = new MutationObserver(() => this.fit()); this.mo.observe(box, { attributes: true, attributeFilter: ['class'] });
  }
  stop() { (this.root || document).removeEventListener('scroll', this.sc); this.io.disconnect(); this.ro.disconnect(); this.mo.disconnect(); this.L = []; this.M.clear(); }
  key() { return Math.round(this.box.clientWidth) + this.box.className; }
  add(el, html, est) { const s = { el, html, est, on: false, h: 0, k: '' }; this.L.push(s); this.M.set(el, s); el.style.height = Math.round(est()) + 'px'; this.io.observe(el); return s; }
  /** 外头清空过容器的，把已经不在的格子去掉 */
  prune() { if (this.L.length && this.L[0].el.parentNode && this.L.at(-1).el.parentNode) return; this.L = this.L.filter(s => { if (this.box.contains(s.el)) return true; this.io.unobserve(s.el); this.M.delete(s.el); return false; }); }
  /** 宽度或筛选变了：没写入的格子重新估高 */
  fit() { const w = this.box.clientWidth; if (!w) return; const k = this.key(); const old = this.stale; this.stale = false; if (k === this.k && !old) return; const had = this.k || old; this.k = k; if (had) this.hold(() => { for (const s of this.L) if (!s.on) { const h = Math.round(s.k === k ? s.h : s.est()); s.el.style.height = h + 'px'; } }); this.now(); if (old) this.o.back?.(); }
  busy(s) { if (s.el.contains(document.activeElement)) return true; const z = getSelection(); return !!z && !z.isCollapsed && z.containsNode(s.el, true); }
  up(s) { if (s.on) return; s.on = true; s.el.innerHTML = s.html(); s.el.style.height = ''; this.o.on?.(s); }
  down(s) { if (!s.on) return; if (this.L.length - this.L.indexOf(s) <= this.o.last || this.busy(s)) { (this.late ||= new Set()).add(s); return; } const h = s.el.getBoundingClientRect().height; if (h) { s.h = h; s.k = this.key(); } s.on = false; this.o.off?.(s); s.el.style.height = (h || Math.round(s.est())) + 'px'; s.el.textContent = ''; }
  top() { return this.root ? this.root.getBoundingClientRect().top : 0; }
  /** 顶端在 y 以下的第一格 */
  at(y) { let a = 0, b = this.L.length; while (a < b) { const c = a + b >> 1, s = this.L[c].el, r = s.getBoundingClientRect(); if (!r.height && !s.offsetParent) { /* 隐去的格子没有位置：往后找一个有的 */ let d = c + 1; while (d < b && !this.L[d].el.offsetParent) d++; if (d >= b) { b = c; continue; } if (this.L[d].el.getBoundingClientRect().bottom > y) b = c; else a = d + 1; continue; } if (r.bottom > y) b = c; else a = c + 1; } while (a < this.L.length && !this.L[a].el.offsetParent) a++; return a; }
  /** 改动高度，同时让眼前那一格留在原处 */
  hold(f) { const t = this.top(), s = this.L[this.at(t)], a = s?.el.getBoundingClientRect().top; if (s && a < t + this.view()) { f(); const d = s.el.getBoundingClientRect().top - a; if (Math.abs(d) > .5) { if (this.root) this.root.scrollTop += d; else scrollBy({ top: d, behavior: 'instant' }); } this.o.change?.(Math.abs(d) > .5 ? d : 0); } else { f(); this.o.change?.(0); } }
  view() { return this.root ? this.root.clientHeight : innerHeight; }
  swap(up, dn) { up = up.filter(s => !s.on); dn = dn.filter(s => s.on); if (!up.length && !dn.length) return; this.hold(() => { for (const s of dn) this.down(s); for (const s of up) this.up(s); }); }
  /** 立刻把眼前这一段写好，不等浏览器来通知；跳到别处以后用 */
  now() { if (!this.box.getClientRects().length) return; for (let n = 0; n < 4; n++) { const t = this.top(), v = this.view(), m = this.o.margin / 3, U = []; for (let i = this.at(t - m); i < this.L.length; i++) { const s = this.L[i]; if (!s.el.offsetParent) continue; if (s.el.getBoundingClientRect().top > t + v + m) break; if (!s.on) U.push(s); } if (!U.length) break; this.swap(U, []); } }
  /** 全部写好，做一件事（例如复制全文），再撤下 */
  whole(f) { const L = this.L.filter(s => !s.on); this.hold(() => L.forEach(s => this.up(s))); const r = f(); this.hold(() => L.forEach(s => this.down(s))); this.now(); return r; }
}

/**
 * 同一种条目的长列表。items 任意；one(条目, 序号) 写一条；o: {tag, cls 每一段的标签和类名, est 一行大约多高, gap, size 每段多少行, before, after, mem 上次量得的高度}
 * 返回 {now, show(序号) 先写好那一条, refresh 就地重写眼前的几段, stop}
 */
export function vlist(box, items, one, o = {}) {
  const { tag = 'div', cls = '', est = 98, gap = 0, before = '', after = '' } = o, mem = o.mem || {}; let S, n = 0, avg = mem.avg || est;
  const cols = () => { const t = getComputedStyle(box); return t.display.includes('grid') && !t.gridTemplateColumns.includes('(') && t.gridTemplateColumns !== 'none' ? t.gridTemplateColumns.split(' ').length : 1; }, size = () => { const c = cols(); return Math.ceil((o.size || 20) / c) * c; };
  const build = () => {
    const c = cols(); n = size(); S?.stop(); const N = Math.ceil(items.length / n); box.innerHTML = before + `<${tag} class="vk ${cls}"></${tag}>`.repeat(N) + after; const E = box.querySelectorAll(':scope > .vk'), rows = i => Math.ceil((Math.min(items.length, (i + 1) * n) - i * n) / c);
    S = new Slots(box, { margin: o.margin || 900, on: s => { s.fresh = true; } }); E.forEach((e, i) => { const s = S.add(e, () => items.slice(i * n, (i + 1) * n).map((x, j) => one(x, i * n + j)).join(''), () => mem.h?.[i] || rows(i) * (avg + gap) - gap); s.i = i; });
    S.o.change = () => { for (const s of S.L) if (s.fresh) { s.fresh = false; const h = s.el.getBoundingClientRect().height; if (h) { (mem.h ||= [])[s.i] = h; if (!mem.avg) { avg = mem.avg = (h + gap) / rows(s.i) - gap; for (const q of S.L) if (!q.on && !mem.h[q.i]) q.el.style.height = Math.round(q.est()) + 'px'; } } } };
    /* 不分先后，头一段总先写好 */ if (E.length && !o.wait) S.up(S.L[0]), S.o.change();
  };
  build(); const ro = new ResizeObserver(() => { if (!box.isConnected) return ro.disconnect(); if (!box.clientWidth) return; const w = Math.round(box.clientWidth); if (mem.w !== w) { if (mem.w) { mem.h = null; mem.avg = 0; } mem.w = w; } if (size() !== n) build(); S.now(); }); ro.observe(box); S.now();
  return { now: () => S.now(), show(i) { const s = S.L[Math.floor(i / n)]; if (s && !s.on) S.swap([s], []); }, refresh() { const a = document.activeElement, id = box.contains(a) && a.dataset.id; S.hold(() => { for (const s of S.L) if (s.on) s.el.innerHTML = s.html(); }); if (id) box.querySelector(`[data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true }); }, stop() { ro.disconnect(); S.stop(); } };
}

/** 夹在一大段文字里的长列表：先写占位，等整段放进页面以后再由 vfill 填上。短的照常直接写 */
const wait = new Map(), live = new Map(), memo = new Map();
export function vput(key, items, one, o = {}) { const t = o.tag || 'div'; if (items.length <= (o.min || 40)) { wait.delete(key); return `<${t} class="${o.cls || ''}">${items.map(one).join('')}</${t}>`; } wait.set(key, [items, one, o]); return `<div class="vl" data-vl="${key}"></div>`; }
export function vfill(el, top) { for (const b of el.querySelectorAll('[data-vl]')) { const k = b.dataset.vl, w = wait.get(k); if (!w) continue; live.get(k)?.stop(); let m = memo.get(k); if (!m || m.n !== w[0].length) memo.set(k, m = { n: w[0].length, avg: m?.avg, w: m?.w }); live.set(k, vlist(b, w[0], w[1], { ...w[2], mem: m })); } if (top != null) { el.scrollTop = top; for (const b of el.querySelectorAll('[data-vl]')) live.get(b.dataset.vl)?.now(); } }
export const vshow = (key, i) => { if (wait.has(key)) live.get(key)?.show(i); };
