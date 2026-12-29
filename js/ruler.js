// 放大的刻度尺：圆钮停在正中，拖动的是尺子。三档：世纪、年、月；月这一档按有日期的战局分步，没有月份记载的年份只到年
import { Y0, Y1 } from './years.js';
/** 年份排成连续的数，没有公元 0 年 */
const lin = y => y < 0 ? y + 1 : y, unlin = v => v <= 0 ? v - 1 : v, short = y => y < 0 ? '前' + -y : '' + y;
const A = lin(Y0), Z = lin(Y1) + 1, cl = (v, a, b) => v < a ? a : v > b ? b : v, FT = (w, s) => `${w} ${s}px "Noto Sans SC",sans-serif`;
export const ZM = [['世纪', 1.7], ['年', 15], ['月', 372]];
const COL = { map: '#ffffff', war: '#cfa2f5', reign: '#f5bd5a', ev: '#6fdcb0' };
/** 月日（如 813）在一年里占几分 */
const dayF = d => (Math.floor(d / 100) - 1 + (d % 100 - 1) / 31) / 12;

export class Ruler {
  /** o: { nodes() 所有节点, stages(y) 这一年有日期的几步或空, set(y, st, end) 换到某一刻, pick(节点), halt() } */
  constructor(el, o) {
    this.el = el; this.o = o; this.z = 1; this.pos = A; this.y = Y0; this.st = null; this.hits = [];
    el.innerHTML = '<button class="rb" data-d="-1"></button><canvas></canvas><button class="rb" data-d="1"></button>'; this.cv = el.children[1]; this.c = this.cv.getContext('2d');
    for (const b of el.querySelectorAll('.rb')) { b.innerHTML = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${b.dataset.d < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}"/></svg>`; this.hold(b); }
    this.bind(); new ResizeObserver(() => this.draw()).observe(this.cv); document.fonts?.ready.then(() => this.draw());
  }
  get S() { return ZM[this.z][1]; }
  zoom(z) { this.z = z; this.stop(); this.pos = this.canon(this.y, this.st); const u = ['十年', '一年', '一步'][z]; this.el.firstChild.setAttribute('aria-label', '后退' + u); this.el.lastChild.setAttribute('aria-label', '前进' + u); this.el.firstChild.title = '后退' + u; this.el.lastChild.title = '前进' + u; this.draw(); }
  /** 某一刻在尺子上的位置 */
  canon(y, st) { const L = this.o.stages(y); return lin(y) + (L && st != null && L[st] ? Math.min(.995, dayF(L[st][4]) + .001) : L && this.z === 2 ? .99 : .5); }
  /** 尺子上的位置是哪一刻 */
  at(p) { p = cl(p, A, Z - .001); const Y = Math.floor(p), y = unlin(Y); let st = null; if (this.z === 2) { const L = this.o.stages(y); if (L) { st = 0; L.forEach((s, i) => { if (dayF(s[4]) <= p - Y) st = i; }); } } return [y, st]; }
  same(y, st) { const [a, b] = this.at(this.pos), n = this.o.stages(y)?.length; return a === y && (b === st || st == null && b === n - 1); }
  /** 外面换了年份；ms 为滑过去的时长 */
  set(y, st, ms = 0) {
    this.y = y; this.st = st; const s = (k, v) => this.el.setAttribute('aria-' + k, v); s('valuemin', Y0); s('valuemax', Y1); s('valuenow', y); s('valuetext', this.word());
    if (this.drag || this.z === 2 && this.same(y, st)) { if (!this.drag) this.stop(); this.draw(); return; } const to = this.canon(y, st); if (this.an && Math.abs(this.an.to - to) < 1e-6) return; if (Math.abs(to - this.pos) < 1e-6) { this.stop(); this.draw(); return; }
    if (!ms || matchMedia('(prefers-reduced-motion: reduce)').matches) { this.stop(); this.pos = to; this.draw(); return; }
    this.stop(); const an = this.an = { a: this.pos, to, t0: performance.now(), ms }, go = n => { if (this.an !== an) return; const t = cl((n - an.t0) / ms, 0, 1); this.pos = an.a + (an.to - an.a) * (1 - (1 - t) ** 2); if (t >= 1) this.an = null; this.draw(); if (t < 1) requestAnimationFrame(go); }; requestAnimationFrame(go);
  }
  stop() { this.an = null; }
  word() { const L = this.o.stages(this.y), n = short(this.y).replace('前', '公元前') + '年'; return L && this.st != null && L[this.st] ? n + ' ' + L[this.st][0] : n; }
  /** 前进或后退一格 */
  step(d) {
    this.stop(); if (this.z === 2) { const L = this.o.stages(this.y); if (L) { const j = (this.st ?? L.length - 1) + d; if (j >= 0 && j < L.length) return this.jump(this.y, j); } }
    const y = unlin(cl(lin(this.y) + d * (this.z ? 1 : 10), A, Z - 1)); if (y === this.y) return; const L = this.z === 2 && this.o.stages(y); this.jump(y, L ? d > 0 ? 0 : L.length - 1 : null);
  }
  jump(y, st) { this.o.halt(); this.pos = this.canon(y, st); this.o.set(y, st, true); }
  hold(b) { let t = 0; const d = +b.dataset.d, off = () => { clearTimeout(t); clearInterval(t); }; b.addEventListener('pointerdown', e => { if (e.button) return; off(); t = setTimeout(() => { t = setInterval(() => this.step(d), 110); b.held = 1; }, 380); }); for (const k of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(k, off); b.addEventListener('click', () => { if (b.held) { b.held = 0; return; } this.step(d); }); }
  bind() {
    const c = this.cv; let x0 = 0, p0 = 0, mv = false, wt = 0; const go = end => { const [y, st] = this.at(this.pos); if (end || y !== this.y || st !== this.st && this.z === 2) { this.y = y; this.st = st; this.o.set(y, st, end); } this.draw(); };
    const find = e => { const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; return this.hits.find(h => x >= h.a && x <= h.b && y >= h.t && y <= h.u); };
    c.addEventListener('pointerdown', e => { if (e.button) return; c.setPointerCapture(e.pointerId); this.o.halt(); this.stop(); this.drag = true; mv = false; x0 = e.clientX; p0 = this.pos; });
    c.addEventListener('pointermove', e => { if (!this.drag) { const h = find(e); c.title = h ? h.n : ''; c.style.cursor = h ? 'pointer' : ''; return; } if (!mv && Math.abs(e.clientX - x0) < 4) return; mv = true; c.classList.add('on'); this.pos = cl(p0 - (e.clientX - x0) / this.S, A, Z - .001); go(false); });
    const up = e => { if (!this.drag) return; this.drag = false; c.classList.remove('on'); if (mv) return go(true); if (e.type !== 'pointerup') return; const h = find(e); if (h?.go) return h.go(); const r = c.getBoundingClientRect(), [y, st] = this.at(this.pos + (e.clientX - r.left - r.width / 2) / this.S); if (this.z === 2) this.pos = this.canon(y, st); this.o.set(y, st, true); }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', e => { e.preventDefault(); const d = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode ? 30 : 1); if (!this.drag) this.o.halt(); this.stop(); this.drag = true; this.pos = cl(this.pos + d * .6 / this.S, A, Z - .001); go(false); clearTimeout(wt); wt = setTimeout(() => { this.drag = false; go(true); }, 200); }, { passive: false });
    this.el.addEventListener('keydown', e => { if (e.target !== this.el) return; const d = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: -1, ArrowUp: 1 }[e.key]; if (d) { e.preventDefault(); this.step(d); } });
  }
  draw() {
    const w = this.cv.clientWidth, h = this.cv.clientHeight, d = Math.min(3, devicePixelRatio || 1); if (!w) return; if (this.cv.width !== Math.round(w * d) || this.cv.height !== Math.round(h * d)) { this.cv.width = Math.round(w * d); this.cv.height = Math.round(h * d); }
    const c = this.c, S = this.S, z = this.z, m = w / 2, X = p => m + (p - this.pos) * S, a = Math.max(A, Math.floor(this.pos - m / S) - 1), b = Math.min(Z, Math.ceil(this.pos + m / S) + 1), base = 25, low = 43; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h); c.textBaseline = 'middle'; c.lineCap = 'round'; this.hits = [];
    const line = (x, y0, y1, col, lw = 1) => { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y1); c.stroke(); }, clash = (L, x0, x1) => L.some(q => x0 < q[1] && x1 > q[0]);
    c.strokeStyle = 'rgba(255,255,255,.34)'; c.lineWidth = 2; c.beginPath(); c.moveTo(Math.max(0, X(A)), base); c.lineTo(Math.min(w, X(Z)), base); c.stroke();
    // 正中的日期先占位置，别的字让开
    c.font = FT(700, 14); const now = this.word(), nw = c.measureText(now).width / 2 + 8, low0 = [[m - nw, m + nw]], top0 = []; c.textAlign = 'center'; c.fillStyle = '#fff'; c.fillText(now, m, low);
    const put = (t, x, al = 'center', col = 'rgba(219,228,248,.82)', f = FT(500, 12)) => { c.font = f; const k = c.measureText(t).width, x0 = al === 'left' ? x : x - k / 2; if (x0 < -2 || x0 + k > w + 2 || clash(low0, x0 - 5, x0 + k + 5)) return; low0.push([x0, x0 + k]); c.textAlign = 'left'; c.fillStyle = col; c.fillText(t, x0, low); };
    if (z < 2) for (let Y = a; Y < b; Y++) { const y = unlin(Y), q = Math.abs(y); if (!z && q % 10) continue; const big = z ? q % 10 === 0 : q % 100 === 0, mid = z ? q % 5 === 0 : q % 50 === 0, x = X(Y + .5); line(x, base, base + (big ? 9 : mid ? 7 : 4.5), `rgba(255,255,255,${big ? .85 : mid ? .6 : .36})`, big ? 1.6 : 1); if (big || z && mid) put(short(y), x); }
    else for (let Y = a; Y < b; Y++) { const y = unlin(Y), L = this.o.stages(y), x = X(Y); line(x, base - 9, base + 9, '#fff', 1.8); put(short(y) + '年', cl(x + 7, 6, Math.max(6, X(Y + 1) - 60)), 'left', '#fff', FT(700, 12.5)); for (let i = 1; i < 12; i++) line(X(Y + i / 12), base, base + 6, `rgba(255,255,255,${L ? .6 : .2})`); if (L) for (let i = 0; i < 12; i++) put(i + 1 + '月', X(Y + (i + .5) / 12)); else put('这一年的史料只细到年', X(Y + .5), 'center', 'rgba(219,228,248,.6)', FT(400, 12)); }
    // 节点：圆点在尺上，名称写在上面，写不下就只留圆点
    const tag = (t, x, n, go, col) => { c.font = FT(500, 12); const T = window.I18N?.on ? I18N.t(t) : t, M = window.I18N?.on ? 26 : 11, s = [...T].length > M ? [...T].slice(0, M - 1).join('') + '…' : T, k = c.measureText(s).width, x0 = x - 4; if (x0 < 0 || x0 + k > w || clash(top0, x0 - 6, x0 + k + 8)) return; top0.push([x0, x0 + k]); c.textAlign = 'left'; c.fillStyle = col; c.fillText(s, x0, 8); this.hits.push({ a: x0 - 3, b: x0 + k + 3, t: 0, u: 16, n, go }); }, spot = (x, col, n, go, r = 4) => { c.fillStyle = col; c.strokeStyle = '#15296a'; c.lineWidth = 1.6; c.beginPath(); c.arc(x, base, r, 0, 7); c.fill(); c.stroke(); this.hits.push({ a: x - 7, b: x + 7, t: 15, u: 35, n, go }); };
    if (z === 2) for (let Y = a; Y < b; Y++) { const y = unlin(Y), L = this.o.stages(y); if (L) L.forEach((s, i) => { const x = X(Y + dayF(s[4])); if (x < -8 || x > w + 8) return; const go = () => this.jump(y, i), n = `${short(y)}年 ${s[0]}：${s[1]}`; spot(x, COL.ev, n, go); tag(s[0], x, n, go, COL.ev); }); }
    const nod = [], dup = new Map(); for (const n of this.o.nodes()) { const Y = lin(n.y); if (Y < a || Y >= b) continue; const i = dup.get(Y) || 0; dup.set(Y, i + 1); if (z === 2 && this.o.stages(n.y)) continue; const x = X(Y + (z === 2 ? .3 : .5)) + (z === 2 ? i * 130 : 0); if (x > -6 && x < w + 6) nod.push([n, x, i]); }
    for (const [n, x, i] of nod) if (!i || z === 2) spot(x, COL[n.k] || '#fff', `${short(n.y)}年 ${n.n}`, () => this.o.pick(n), z ? 4 : 3); if (z) for (const [n, x] of nod.sort((p, q) => (p[0].k === 'map') - (q[0].k === 'map') || Math.abs(p[1] - m) - Math.abs(q[1] - m))) tag(n.n, x, `${short(n.y)}年 ${n.n}`, () => this.o.pick(n), 'rgba(235,240,252,.92)');
    c.fillStyle = '#fff'; c.strokeStyle = '#c2362b'; c.lineWidth = 3.4; c.beginPath(); c.arc(m, base, 6.4, 0, 7); c.fill(); c.stroke();
  }
}
