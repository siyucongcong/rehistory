// 大事记：按年分章、按月分节，逐条追加；各页共用
import { esc, rich, calm } from './ui.js'; import { Slots } from './vlist.js';

/** 标了史书的：收了原文的先列原文、再列白话；没收原文的写明是概括，不当引文 */
const from = s => s ? `<cite>据${esc(s)}概括</cite>` : '', quoted = s => `<div class="yw"><blockquote>${esc(s.q)}</blockquote><cite>${esc(s.src)}</cite>${s.g ? `<p><i>白话</i>${esc(s.g)}</p>` : `<p class="eo"><i>英译</i>原文大意：${esc(s.q)}</p>`}</div>`;
/** 一条：记事、解析、史载 */
export const entry = (l, ctx) => { const x = l.x; return `<div class="en w${x.w}${x.sum ? ' sum' : ''}${x.dif ? ' dif' : ''}${x.me ? ' me' : ''}">${x.t.length ? `<p>${x.shi === 1 ? '<i class="sh">史实</i>' : ''}${rich(x.t, ctx)}${x.yw ? '' : from(x.src)}</p>` : ''}${x.yw ? quoted(x.yw) : ''}${x.x?.length ? `<p class="an">${rich(x.x, ctx)}</p>` : ''}${x.shi && x.shi !== 1 ? `<p class="shi">${x.shi.hy ? '历史上没有这件事，是推演设定的：' : '史实：'}${esc(x.shi.d)}${from(x.shi.src)}</p>` : ''}</div>`; };
/** 每一年占一格，只有眼前几年真正写进页面；最末两年常在，续写就写在那里 */
const book = el => { let S = el._book; if (S && el.contains(S.box)) S.prune(); else S = el._book = new Slots(el, { last: 2, back: () => { const f = el._late; el._late = null; f?.(); }, on: s => mark(s.el, el._at), off: s => { mark(s.el); s.html = keep(s.el.innerHTML); } }); return S; };
const keep = h => () => h, mark = (a, i) => { for (const b of a.querySelectorAll('.mo.on')) b.classList.remove('on'); if (i != null) for (const b of a.querySelectorAll(`.mo[data-i="${i}"]`)) b.classList.add('on'); };
/** 一条大约几行：按字数估 */
const len = t => t.reduce((n, x) => n + (typeof x === 'string' ? x.length : Array.isArray(x) ? len(x) : (x?.n || x?.t || '四个字').length), 0);
const guess = (el, Q) => () => { const w = Math.max(160, el.clientWidth - (el.closest('.past') ? 40 : 86)), all = el.classList.contains('all'), an = !el.classList.contains('noan'); let h = 44; for (const [v, a, b, c, q] of Q) if (all || v > 1) h += Math.ceil(a * 16.4 / w) * 30 + (b && an ? Math.ceil((b * 14.4 + 26) / w) * 24.5 : 0) + (c ? Math.ceil((c * 14.4 + 80) / w) * 30 + 10 : 0) + (q ? Math.ceil(q[0] * 16 / (w - 12)) * 29.6 + Math.ceil((q[1] && q[1] * 14 + 40) / (w - 12)) * 25.2 + 40 : 0) + 6; return h; };
/** 续写。o: {yr(y) 年题, mo(m,y) 月题, ctx 设色, play 正在播放, fast 疾速} */
export function put(el, L, o) {
  if (!el || !L.length) return; const near = el.scrollHeight - el.scrollTop - el.clientHeight < 140, Y = [], S = book(el);
  // 先按年、按月归拢，再整段写进去：几百年的记事逐条插入会卡住
  for (const l of L) { if (!l.x.w || (!l.x.t.length && !l.x.x?.length)) continue; const e = l.e, key = l.x.sum ? 's' : e.k === '即位' ? 'o' : e.u ? 'u' : String(e.m); let y = Y.at(-1); if (!y || y.y !== e.y) Y.push(y = { y: e.y, w: 0, M: [], Q: [] }); let m = y.M.at(-1); if (!m || m.key !== key) y.M.push(m = { key, e, L: [], w: 0 }); m.at = l.at; m.w = Math.max(m.w, l.x.w); y.w = Math.max(y.w, l.x.w); m.L.push(l); y.Q.push([l.x.w, len(l.x.t) + (l.x.yw ? 0 : l.x.src ? l.x.src.length + 3 : 0), l.x.x?.length ? len(l.x.x) : 0, l.x.shi && l.x.shi !== 1 ? l.x.shi.d.length : 0, l.x.yw ? [l.x.yw.q.length, (l.x.yw.g || (window.I18N?.on ? l.x.yw.q : '')).length] : 0]); }
  const es = m => m.L.map(l => entry(l, o.ctx)).join(''), month = m => `<div class="mo" data-m="${m.key}" data-i="${m.at}" data-w="${m.w}"><button class="ml" data-i="${m.at}" title="回看这时的地图">${{ s: '年终', o: '开局', u: '这一年' }[m.key] || esc(o.mo(m.e.m, m.e.y))}</button><div class="es">${es(m)}</div></div>`, a = el.lastElementChild; let from = 0;
  if (Y.length && a?.dataset.y === String(Y[0].y)) { const s = S.M.get(a); if (s) S.up(s); const y = Y[0], b = a.lastElementChild, m = y.M[0]; let k = 0; from = 1; a.dataset.w = Math.max(+a.dataset.w || 0, y.w); a.dataset.z = y.M.at(-1).at; s?.Q?.push(...y.Q); if (b.dataset.m === m.key) { k = 1; b.dataset.i = b.firstElementChild.dataset.i = m.at; b.dataset.w = Math.max(+b.dataset.w || 0, m.w); b.lastElementChild.insertAdjacentHTML('beforeend', es(m)); } if (y.M.length > k) a.insertAdjacentHTML('beforeend', y.M.slice(k).map(month).join('')); }
  const N = Y.slice(from); if (N.length) {
    const was = S.L.slice(-2); el.insertAdjacentHTML('beforeend', N.map(y => `<article data-y="${y.y}" data-w="${y.w}" data-a="${y.M[0].at}" data-z="${y.M.at(-1).at}"></article>`).join('')); let e = el.children[el.children.length - N.length];
    for (const y of N) { const s = S.add(e, () => `<h3>${esc(o.yr(y.y))}</h3>${y.M.map(month).join('')}`, guess(el, y.Q)); s.Q = y.Q; e = e.nextElementSibling; }
    for (const s of S.L.slice(-2)) S.up(s); /* 让位的那两年重新看一眼要不要撤下 */ for (const s of was) if (s.on) { S.io.unobserve(s.el); S.io.observe(s.el); }
  }
  if (near || o.play) { if (calm.matches || !o.play || o.fast) bottom(el); else el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' }); } else S.now();
}
/** 翻到最末。屏幕外的年份高度是估的，翻过去以后再校正一两回 */
export function bottom(el, n = 3) { if (!el.clientHeight) { /* 正收起来：展开时再翻 */ el._late = () => bottom(el); return; } el.scrollTop = el.scrollHeight; el._book?.now(); if (el.scrollHeight - el.scrollTop - el.clientHeight > 1) el.scrollTop = el.scrollHeight; if (n) requestAnimationFrame(() => { if (el.scrollHeight - el.scrollTop - el.clientHeight > 1) bottom(el, n - 1); }); }
/** 翻到第 k 个月；live 则翻至末尾 */
export function toLine(el, k, live) {
  if (!el) return; if (!el.clientHeight) { el._late = () => toLine(el, k, live); return; } el._at = null; const S = el._book; el.querySelectorAll('.mo.on').forEach(x => x.classList.remove('on')); if (live) { bottom(el); return; } if (!S) return;
  let lo = 0, hi = S.L.length; while (lo < hi) { const c = lo + hi >> 1; if (+S.L[c].el.dataset.a <= k) lo = c + 1; else hi = c; }
  let b = null; while (--lo >= 0 && !b) { const s = S.L[lo]; if (!s.el.offsetParent) continue; if (!s.on) S.swap([s], []); b = [...s.el.querySelectorAll('.mo')].filter(x => +x.dataset.i <= k && x.offsetParent).at(-1); }
  if (b) { el._at = b.dataset.i; b.classList.add('on'); const go = () => { el.scrollTop += b.getBoundingClientRect().top - el.getBoundingClientRect().top - el.clientHeight * .4; S.now(); }; go(); go(); requestAnimationFrame(() => { if (b.isConnected && b.classList.contains('on')) go(); }); }
}
/** 整份大事记的文字，照眼下的筛选 */
export const textOf = el => { const f = () => [...el.querySelectorAll('article')].filter(a => a.offsetParent).map(a => a.innerText.trim()).join('\n\n'); return el._book ? el._book.whole(f) : f(); };
