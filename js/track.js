// 时间轴：刻度从头到尾不变，圆钮按每一步的用时匀速前移，只进不退；一局结束后，整条轴平滑舒展到本局的实际长度
export class Track {
  constructor(el) {
    el.innerHTML = '<span></span><div class="trk"><b></b><div class="kn"><u></u></div></div><span></span><em hidden></em>'; const t = el.querySelector('.trk');
    Object.assign(this, { el, t, a: el.firstChild, z: t.nextSibling, b: t.firstChild, k: t.lastChild, M: new Map(), id: undefined, n: null, at: 0, d: 0, ov: 0 });
  }
  /**
   * id 同一局不变；n 本局刻度长度，变了便是换刻度；from/to 两端的字；H 已推到何处、V 正看到何处，皆 0–1；
   * marks [{k 唯一键, x 0–1, c 类名, tip, bg}]；ms 本步用时：推演中匀速走完，0 则立即到位
   */
  draw({ id, n, from, to, H, V = H, marks = [], ms = 0, min = 0, max = 1, now = 0, text = '' }) {
    const same = this.id === id, fit = same && this.n !== n, t = performance.now(), pct = v => `${(Math.max(0, Math.min(1, v)) * 100).toFixed(3)}%`; this.id = id; this.n = n;
    if (!same) { for (const i of this.M.values()) i.remove(); this.M.clear(); ms = 0; } let ease = 'linear';
    if (fit) { ms = 700; ease = 'cubic-bezier(.3,.6,.2,1)'; } else if (ms) { const gap = t - this.at - this.d; if (gap > 0 && gap < 500) this.ov = this.ov * .6 + gap * .4; this.at = t; this.d = ms; ms += Math.min(200, this.ov) + 16; } // 两步之间算地图、写编年也要时间，把这一小段并入，圆钮便不会一顿一顿
    const tr = ms ? `transform ${Math.round(ms)}ms ${ease}` : 'none'; this.b.style.transition = this.k.style.transition = tr; this.b.style.transform = `scaleX(${Math.max(0, Math.min(1, H)).toFixed(5)})`; this.k.style.transform = `translate3d(${pct(V)},0,0)`; this.t.classList.toggle('fit', fit);
    if (this.a.textContent !== from) this.a.textContent = from; if (this.z.textContent !== to) this.z.textContent = to;
    const seen = new Set(); for (const m of marks) { seen.add(m.k); const l = pct(m.x); let i = this.M.get(m.k); if (!i) { i = document.createElement('i'); i.className = m.c; i.title = m.tip; if (m.bg) i.style.background = m.bg; this.t.insertBefore(i, this.k); this.M.set(m.k, i); } if (i.at !== l) i.style.left = i.at = l; }
    for (const [k, i] of this.M) if (!seen.has(k)) { i.remove(); this.M.delete(k); }
    const s = (k, v) => this.el.setAttribute('aria-' + k, v); s('valuemin', min); s('valuemax', max); s('valuenow', now); s('valuetext', text);
  }
  /** 指针所在处占全轴几分 */
  frac(e) { const r = this.t.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); }
  tip(s, e) { const z = this.el.lastChild, b = this.el.getBoundingClientRect(); z.textContent = s; z.hidden = false; z.style.left = Math.max(64, Math.min(b.width - 64, e.clientX - b.left)) + 'px'; }
  untip() { this.el.lastChild.hidden = true; }
}
