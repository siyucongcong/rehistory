// 沉浸式跟随哪一国：题头下的小牌子，和选国的名单。推演和历史重演共用
import { $, esc, icon, sheet } from './ui.js'; import { vput, vfill } from './vlist.js'; import { norm, score } from './sift.js';

/** 题头下的小牌子：现在跟随谁，点一下换 */
export const leadChip = (face, n) => !n ? `<button class="lead none" data-a="lead" title="现在各国的事都演。点一下，可以只跟随一国">${icon('flag')}<span>观看</span><b>全部</b>${icon('more')}</button>` : `<button class="lead" data-a="lead" title="沉浸模式只演这一国和与它有关的事。点一下，可以换一国或取消跟随">${face}<span>跟随</span><b>${esc(n)}</b>${icon('more')}</button>`;
/** 选国。L 诸项 {i 序号, n 名字, sub 说明, v 右侧的数, face 头像, alt 也能搜到的名字}，cur 现在跟随的，on(i) 选定 */
export function pickLead({ L, cur, on, what = '国家', all = '各国' }) {
  const d = sheet(`<h2>跟随哪一方</h2><p class="mut">选一方以后，沉浸模式只演它自己的事，和别人冲着它来的事。其他${what}的事照样发生，都记在大事记里。</p>${L.length > 8 ? '<label class="sr" for="ld-q">搜索</label><input id="ld-q" type="search" placeholder="搜国名或君主名" autocomplete="off">' : ''}<ul class="facs lda"><li class="${cur < 0 ? 'on' : ''}"><button class="fr" data-ld="-1" aria-pressed="${cur < 0}"><i>${icon('list')}</i><span class="nm"><b>观看全部</b><small>不跟随谁，${all}的事都演出来</small></span><em>${cur < 0 ? '现在这样' : ''}</em></button></li></ul><div class="ldl"></div>`, { label: '跟随哪一方', cls: 'hold ldp', key: 'lead' }), box = $('.ldl', d);
  const draw = q => { const S = q.trim() ? L.map(x => [score(q, [norm(x.n), ...(x.alt || []).map(norm)]), x]).filter(x => x[0]).sort((a, b) => b[0] - a[0]).map(x => x[1]) : L; box.innerHTML = S.length ? vput('lead', S, x => `<li class="${x.i === cur ? 'on' : ''}"><button class="fr" data-ld="${x.i}" aria-pressed="${x.i === cur}">${x.face}<span class="nm"><b>${esc(x.n)}</b><small>${esc(x.sub || '')}</small></span><em>${x.i === cur ? '正在跟随' : esc(x.v || '')}</em></button></li>`, { tag: 'ul', cls: 'facs', est: 66 }) : `<p class="mut">没有找到“${esc(q.trim())}”。</p>`; vfill(box); };
  draw(''); $('#ld-q', d)?.addEventListener('input', e => { if (!e.isComposing) draw(e.target.value); }); $('#ld-q', d)?.addEventListener('compositionend', e => draw(e.target.value));
  d.addEventListener('click', e => { const b = e.target.closest('[data-ld]'); if (!b) return; e.stopPropagation(); d.close(); on(+b.dataset.ld); }); return d;
}

/** 回顾历史题头下的小牌子：锁定了什么，点一下改，点叉解除 */
export const lockChip = (face, n) => !n ? `<button class="lead none" data-a="lead" title="现在各国的事都看。点一下，可以锁定几个国家">${icon('flag')}<span>观看</span><b>全部</b>${icon('more')}</button>` : `<div class="lead lkd"><button data-a="lead" title="只看锁定的内容。点一下可以改">${face || icon('lock')}<span>锁定</span><b>${esc(n)}</b></button><button data-a="unlock" aria-label="解除锁定" title="解除锁定">${icon('x')}</button></div>`;
/** 锁定哪些国家：可以选多个，名单开着，点一个算一个 */
export function pickLock({ list, more, has, any, toggle, clear }) {
  const d = sheet(`<h2>锁定想看的内容</h2><p class="mut">锁定国家以后，从它兴起到结束都跟着看，镜头随它的疆域变大变小，改了国号也算。可以选多个，再点一下取消。</p><div class="lkt"></div>${'<label class="sr" for="ld-q">搜索</label><input id="ld-q" type="search" placeholder="搜国名或君主名，别的年代的国家也能搜到" autocomplete="off">'}<div class="ldl"></div>`, { label: '锁定想看的内容', cls: 'hold ldp', key: 'lead' }), top = $('.lkt', d), box = $('.ldl', d); let q = '';
  const row = (k, on, ic, n, sub) => `<li class="${on ? 'on' : ''}"><button class="fr" data-ld="${k}" aria-pressed="${on}"><i>${icon(ic)}</i><span class="nm"><b>${n}</b><small>${sub}</small></span><em>${on ? '现在这样' : ''}</em></button></li>`;
  const draw = () => { const L = list(), y = box.closest('dialog, .fly')?.scrollTop, S = q.trim() ? [...L, ...more()].map(x => [score(q, [norm(x.n), ...(x.alt || []).map(norm)]), x]).filter(x => x[0]).sort((a, b) => b[0] - a[0]).map(x => x[1]) : L; top.innerHTML = `<ul class="facs lda">${row(-1, !any(), 'list', '观看全部', '不锁定，各国的事都看')}</ul>`; box.innerHTML = S.length ? vput('lead', S, x => `<li class="${has(x.i) ? 'on' : ''}"><button class="fr" data-ld="${x.i}" aria-pressed="${has(x.i)}">${x.face}<span class="nm"><b>${esc(x.n)}</b><small>${esc(x.sub || '')}</small></span><em>${has(x.i) ? '已锁定' : esc(x.v || '')}</em></button></li>`, { tag: 'ul', cls: 'facs', est: 66 }) : `<p class="mut">没有找到“${esc(q.trim())}”。</p>`; vfill(box); if (y != null) box.closest('dialog, .fly').scrollTop = y; };
  draw(); $('#ld-q', d)?.addEventListener('input', e => { if (!e.isComposing) { q = e.target.value; draw(); } }); $('#ld-q', d)?.addEventListener('compositionend', e => { q = e.target.value; draw(); });
  d.addEventListener('click', e => { const b = e.target.closest('[data-ld]'); if (!b) return; e.stopPropagation(); const k = +b.dataset.ld; if (k === -1) { d.close(); clear(); return; } toggle(k); draw(); }); return d;
}
