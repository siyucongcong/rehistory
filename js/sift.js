// 大事记的筛选：搜君主、地名或国名，可以多选；选好后只列与其中任意一项有关的事。回顾历史和推演共用
import { $, esc, icon } from './ui.js';

export const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ'’]/g, '').replace(/đ/g, 'd').replace(/[\s·・_\-—、，,.（）()／/]/g, '');
/** 只差一个字（写错、多写或漏写） */
const near1 = (a, b) => { if (Math.abs(a.length - b.length) > 1) return false; let i = 0, j = a.length - 1, l = b.length - 1; while (i < a.length && a[i] === b[i]) i++; while (j >= i && l >= i && a[j] === b[l]) j--, l--; return j - i < 1 && l - i < 1; };
/** 所搜的字 k 与名字 n 有多像：0 为不像。全同、开头相同、包含、依次出现（“李民”找到李世民）、只差一字 */
export function like(k, n) {
  if (!k || !n) return 0; if (n === k) return 100; if (n.startsWith(k)) return 82 - Math.min(20, n.length - k.length); if (n.includes(k)) return 62 - Math.min(20, n.length - k.length); if (k.length < 2 || /^[a-z]+$/.test(k)) return 0;
  let i = 0, a = -1, z = 0; for (let j = 0; j < n.length && i < k.length; j++) if (n[j] === k[i]) { if (a < 0) a = j; z = j; i++; } if (i === k.length) return Math.max(12, 40 - (z - a + 1 - k.length) * 4); return k.length > 2 && (near1(k, n) || near1(k, n.slice(0, k.length))) ? 14 : 0;
}
/** 用空格隔开的几个词要都对得上；names 为本名与别名，side 为国号、都城之类的旁证 */
export function score(q, names, side = []) {
  let sum = 0; const W = q.trim().split(/\s+/).map(norm).filter(Boolean); if (!W.length) return 0; if (window.I18N?.on && /^[a-z0-9]+$/.test(W.join(''))) { const E = L => L.concat(L.map(n => I18N.en(n)).filter(Boolean)); names = E(names); side = E(side); } for (const k of W) { let b = 0; names.forEach((n, i) => { b = Math.max(b, like(k, n) - (i ? 3 : 0)); }); if (b < 100) for (const n of side) b = Math.max(b, like(k, n) * .45); if (!b) return 0; sum += b; } return sum / W.length;
}
let no = 0;
/** 一项：{id 唯一号, g 类别, n 名字, s 说明}。find(所搜的字) 返回 [[组名, 诸项]…]，set(诸项) 在选择变化后调用 */
export class Sift {
  constructor(o) {
    this.o = o; this.sel = []; this.at = -1; this.L = []; const id = 'sf' + ++no, el = this.el = document.createElement('div'); el.className = 'sift'; el.setAttribute('role', 'search'); el.setAttribute('aria-label', '筛选事件');
    el.innerHTML = `<div class="sfb">${icon('find')}<div class="sfc"></div><input type="text" id="${id}" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="${id}-l" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" aria-label="搜君主名或地名，只看有关的事"><button class="sfx" aria-label="清空筛选" title="清空筛选" hidden>${icon('x')}</button></div><div class="sfl" id="${id}-l" role="listbox" aria-multiselectable="true" aria-label="可选的君主和地名" hidden></div>`;
    this.inp = $('input', el); this.list = $('.sfl', el); this.id = id; let zh = false; const inp = this.inp;
    inp.addEventListener('focus', () => { o.warm?.(); this.open(); }); inp.addEventListener('blur', () => this.close()); inp.addEventListener('click', () => { if (this.list.hidden) this.open(); });
    inp.addEventListener('compositionstart', () => { zh = true; }); inp.addEventListener('compositionend', () => { zh = false; this.open(); }); inp.addEventListener('input', () => { if (!zh) this.open(); });
    inp.addEventListener('keydown', e => {
      if (e.isComposing) return; e.stopPropagation(); const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); if (this.list.hidden) this.open(); else if (this.L.length) this.mark((this.at + d + this.L.length) % this.L.length, 1); } else if (e.key === 'Enter') { e.preventDefault(); if (!this.list.hidden && this.L[this.at]) this.flip(this.L[this.at]); }
      else if (e.key === 'Escape') { e.preventDefault(); if (inp.value) { inp.value = ''; this.open(); } else this.close(); } else if (e.key === 'Backspace' && !inp.value && this.sel.length) { this.sel.pop(); this.done(); }
    });
    /* 按在名单上时输入框不失焦，好接着选下一项 */ this.list.addEventListener('mousedown', e => e.preventDefault()); this.list.addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (b) this.flip(this.L[+b.dataset.n]); });
    el.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('[data-off]'); if (b) { this.sel.splice(+b.dataset.off, 1); this.done(); } else if (e.target.closest('.sfx')) { inp.value = ''; this.sel = []; this.done(); } else if (e.target.closest('.sfb') && e.target !== inp) inp.focus(); }); this.chips();
  }
  open() {
    const G = this.o.find(this.inp.value), on = new Set(this.sel.map(x => x.id)); this.L = G.flatMap(g => g[1]); this.at = this.inp.value.trim() && this.L.length ? 0 : -1; let n = 0;
    this.list.innerHTML = this.L.length ? G.filter(g => g[1].length).map(([t, L]) => `<div role="group" aria-label="${esc(t)}"><h4>${esc(t)}</h4>${L.map(x => `<div role="option" class="sfo" id="${this.id}-${n}" data-n="${n++}" aria-selected="${on.has(x.id)}"><i>${icon('ok')}</i><b>${esc(x.n)}</b><small>${esc(x.s)}</small></div>`).join('')}</div>`).join('') : `<p class="mut">没有找到“${esc(this.inp.value.trim())}”。换个写法，或者少写几个字试试。</p>`;
    const B = this.el.parentElement?.getBoundingClientRect(), y = $('.sfb', this.el).getBoundingClientRect().bottom; /* 下面地方不够（手机上），名单就往上开 */ const dn = (B ? Math.min(B.bottom, innerHeight) : innerHeight) - y - 14, up = $('.sfb', this.el).getBoundingClientRect().top - 74, top = dn < 240 && up > dn; this.list.classList.toggle('up', top); this.list.style.maxHeight = Math.max(140, Math.min(460, top ? up : dn)) + 'px'; this.list.hidden = false; this.list.scrollTop = 0; this.inp.setAttribute('aria-expanded', 'true'); this.mark(this.at);
  }
  mark(i, go) { this.at = i; for (const e of this.list.querySelectorAll('.at')) e.classList.remove('at'); const e = i >= 0 && this.list.querySelector(`[data-n="${i}"]`); if (e) { e.classList.add('at'); this.inp.setAttribute('aria-activedescendant', e.id); if (go) e.scrollIntoView({ block: 'nearest' }); } else this.inp.removeAttribute('aria-activedescendant'); }
  close() { this.list.hidden = true; this.inp.setAttribute('aria-expanded', 'false'); this.inp.removeAttribute('aria-activedescendant'); }
  flip(x) { const k = this.sel.findIndex(y => y.id === x.id); if (k >= 0) this.sel.splice(k, 1); else this.sel.push(x); const e = this.list.querySelector(`[data-n="${this.L.indexOf(x)}"]`); e?.setAttribute('aria-selected', k < 0); this.done(); /* 选好就清掉所搜的字，名单回到常用项，好接着搜下一个 */ if (this.inp.value) { this.inp.value = ''; this.open(); } }
  done() { this.chips(); this.o.set(this.sel); }
  clear() { if (!this.sel.length && !this.inp.value) return; this.sel = []; this.inp.value = ''; this.chips(); }
  chips() { $('.sfc', this.el).innerHTML = this.sel.map((x, i) => `<button class="sfk" data-off="${i}" aria-label="去掉${esc(x.n)}" title="${esc(x.s)}">${esc(x.n)}${icon('x')}</button>`).join(''); this.inp.placeholder = this.sel.length ? '再加一项' : '搜君主名或地名，只看有关的事'; $('.sfx', this.el).hidden = !this.sel.length; this.el.classList.toggle('has', !!this.sel.length); }
}
/** 几个名字连成一句：甲、乙等 5 项 */
export const said = L => L.length > 3 ? `“${L.slice(0, 2).map(x => x.n).join('”“')}”等 ${L.length} 项` : L.map(x => `“${x.n}”`).join('');
