// 人物关系的界面：布局时的“在野”名单和“场上的人物关系”，推演时的“可以拉拢的人”
import { S, P, colorOf } from './sandbox.js';
import { gen } from './data.js';
import { pickPerson } from './dossier.js';
import { tiesOf, deep, KIND } from './bonds.js';
import { prospects } from './war.js';
import { $, esc, icon, pseal, rich, sheet, toast, ROLE } from './ui.js';

const worth = q => Math.max(gen(q), q.abi[3], q.abi[2] - 4), MAXW = 40;
const dot = q => `<i style="background:${ROLE[q.role]}"></i>${esc(q.n)}`;
/** 场上的人：编号 → { k 属于哪一方（在野为 -1）, lord } */
const roster = () => { const m = new Map(); S.facs.forEach((f, k) => { m.set(f.id, { k, lord: 1 }); for (const t of f.tm || []) m.set(t, { k }); }); for (const id of S.free) if (!m.has(id)) m.set(id, { k: -1 }); return m; };
/** 和这些人有交情、又还没上场的人，按交情和本事排好；附上是谁的什么人 */
export function kith(ids, { min = 50, king = true, fic = true, but = roster() } = {}) {
  const best = new Map(); for (const a of ids) for (const [id, z] of tiesOf(a)) { const q = P(id); if (!q || z.s < min || but.has(id) || (!king && q.role === '君') || (!fic && q.fic)) continue; const v = z.s * .6 + worth(q); if (!(best.get(id)?.v >= v)) best.set(id, { id, v, a, z }); }
  return [...best.values()].sort((x, y) => y.v - x.v);
}
/** 某人和 ids 里交情最深的那位是什么关系，写成一句短话 */
export const whyOf = ids => id => { let b = null; for (const a of ids) { const z = tiesOf(a).get(id); if (z?.w && z.s >= 40 && !(b?.s >= z.s)) b = { ...z, n: P(a)?.n || '' }; } return !b ? '' : b.w.includes(b.n) ? b.w : `和${b.n}：${b.w}`; };

// —— 布局：在野的人 ——
export function wildBox() {
  if (!+S.o.bond) return ''; const L = S.free.map(P).filter(Boolean);
  return `<h2 class="hd wd2">在野<small>${L.length ? `${L.length} 人` : '还没有人'}</small>${L.length ? '<button data-a="unwild">清空</button>' : ''}</h2><p class="mut hint">没有跟随任何一方的人。开局以后，各方会派人去请；手下有对方的熟人，更容易请到。</p>${L.length ? `<div class="tm wild">${L.map(q => `<span class="tc"><button data-p="${esc(q.id)}">${dot(q)}</button><button class="rm" data-unw="${esc(q.id)}" aria-label="移除${esc(q.n)}">${icon('x')}</button></span>`).join('')}</div>` : ''}<div class="qk"><button data-a="wild">${icon('plus')}添加</button>${S.facs.length ? '<button data-a="kith">放入各方的旧识</button>' : ''}${S.facs.length ? `<button data-a="web">${icon('who')}场上的人物关系</button>` : ''}</div>`;
}
/** ed：{ mark 记一笔以便撤销, touch 改动之后重画 }，由布局那边给 */
export function clickWild(d, ed) {
  if (d.unw) { ed.mark(); S.free = S.free.filter(x => x !== d.unw); ed.touch(); return true; }
  switch (d.a) {
    case 'unwild': ed.mark(); S.free = []; ed.touch(); return true;
    case 'web': web(); return true;
    case 'kith': { // 每一方各取几位没上场的旧识，轮流放进来，免得全被一家占去；场上没有小说人物时，不把小说人物带进来
      const fic = [...roster().keys()].some(id => P(id)?.fic), Q = S.facs.map(f => kith([f.id, ...(f.tm || [])], { king: false, fic }).filter(o => o.z.x || o.z.t === '君')), got = new Set(S.free), n0 = got.size; for (let r = 0; r < 8 && got.size < 24; r++) for (const L of Q) { while (L.length && got.has(L[0].id)) L.shift(); if (L.length && got.size < 24) got.add(L.shift().id); }
      if (got.size === n0) { toast('没有找到还没上场的旧识'); return true; } ed.mark(); S.free = [...got]; ed.touch(); toast(`${got.size - n0} 位旧识已经在野，开局以后等各方来请`); return true;
    }
    case 'wild': {
      const all = [...roster().keys()]; ed.mark(); pickPerson({ title: '谁在野？', hint: '点一下放入，再点一下移除，可以连续选多人。这些人开局时不跟随任何一方，各方会派人去请。', first: all.length ? [{ h: '和场上的人有交情', ids: kith(all).slice(0, 30).map(o => o.id) }] : [], why: whyOf(all),
        has: id => S.free.includes(id) ? '在野' : (z => z ? z.lord ? '已是君主' : `在${P(S.facs[z.k].id).n}手下` : '')(roster().get(id)),
        on: q => { if (S.facs.some(f => f.id === q.id)) { toast(`${q.n}已经是场上的君主`); return; } if (S.free.includes(q.id)) S.free = S.free.filter(x => x !== q.id); else if (S.free.length >= MAXW) { toast(`在野的人最多放 ${MAXW} 位`); return; } else { for (const f of S.facs) if (f.tm) f.tm = f.tm.filter(x => x !== q.id); S.free = [...S.free, q.id]; } ed.touch(); } }); return true;
    }
  }
  return false;
}
/** 场上的人物关系：分在两边的旧交、在野的人认识谁、同一方里的仇人 */
export function web() {
  const at = roster(), part = [[], [], []], where = id => { const z = at.get(id); return z.k < 0 ? '在野' : z.lord ? '君主' : `${P(S.facs[z.k].id).n}手下`; };
  for (const [a, x] of at) for (const [b, z] of tiesOf(a)) { const y = at.get(b); if (!y || a >= b) continue; const same = x.k === y.k; if (z.h >= 40 && same && x.k >= 0) part[2].push({ a, b, v: z.h, w: z.hw, t: '有仇' }); if (z.s < 40 || same || (x.lord && y.lord)) continue; const o = { a, b, v: z.s, w: z.w, t: KIND[z.t], d: deep(z.s) }; part[x.k < 0 || y.k < 0 ? 1 : 0].push(o); }
  const one = o => `<li><p class="pr2"><button class="chip" data-p="${esc(o.a)}">${dot(P(o.a))}</button><small>${esc(where(o.a))}</small><button class="chip" data-p="${esc(o.b)}">${dot(P(o.b))}</button><small>${esc(where(o.b))}</small></p><p><b>${esc(o.t)}</b>${o.d ? `<span class="mut">${o.d}</span> ` : ''}${esc(o.w)}</p></li>`;
  const sec = (h, d, L) => { L.sort((p, q) => q.v - p.v); return L.length ? `<section><h3>${h}<small>${L.length} 对</small></h3><p class="mut">${d}</p><ul class="web">${L.slice(0, 10).map(one).join('')}</ul>${L.length > 10 ? `<details class="kin"><summary>还有 ${L.length - 10} 对</summary><ul class="web">${L.slice(10, 120).map(one).join('')}</ul></details>` : ''}</section>` : ''; };
  const h = sec('分在两边的熟人', '推演时，可能有一方出面，劝熟人投过来。', part[0]) + sec('在野的人和场上谁有交情', '有熟人出面，更容易把人请来。', part[1]) + sec('同一方里有仇的人', '放在一起，忠诚会慢慢下降，日子久了可能有人离开。', part[2]);
  sheet(`<h2>场上的人物关系</h2>${h || '<p class="mut">场上的人彼此都不认识。可以给君主添加班底，或者放几位在野的人。</p>'}`, { label: '场上的人物关系', cls: 'wide' }).addEventListener('click', e => { const c = e.target.closest('[data-p]'); if (c) import('./dossier.js').then(m => m.openDossier(c.dataset.p)); });
}

// —— 推演：可以拉拢的人 ——
/** go(id) 派人走一趟，返回这一趟写下的文字 */
export function lure(i, go) {
  const W = S.W, f = W.fac[i], d = sheet('<div class="lure"></div>', { label: `${f.a.n}可以拉拢的人`, cls: 'hold' }), box = $('.lure', d); let last = '';
  const how = s => s >= 80 ? '两人是生死之交' : s >= 50 ? '两人' + deep(s) : '两人认识', ctx = { color: colorOf }, row = o => { const q = P(o.id), g = o.g, m = o.by; return `<li>${pseal(q)}<div><p><button class="rp" data-p="${esc(o.id)}">${esc(q.n)}</button><small>${g ? `在<i style="background:${colorOf(g.i)}"></i>${esc(g.a.n)}手下 · 忠诚 ${Math.round(o.a.loyal)}` : '在野'}</small></p><p class="mut">${m ? `${m === f.a ? `${esc(m.n)}亲自出面` : `由${esc(m.n)}出面`}，${how(o.s)}：${esc(o.tie.w)}。` : '双方不认识，只能直接派人去请。'}</p></div><button data-ask="${esc(o.id)}"><b>${Math.max(1, Math.round(o.p * 100))}%</b>${g ? '派人去劝' : '派人去请'}</button></li>`; };
  const draw = () => { const L = prospects(W, i), A = L.filter(o => o.g), B = L.filter(o => !o.g), part = (h, L) => L.length ? `<h3>${h}<small>${L.length} 人</small></h3><ul>${L.slice(0, 20).map(row).join('')}</ul>` : ''; box.innerHTML = `<h2>${esc(f.a.n)}可以拉拢的人</h2><p class="mut">每年春天，各方自己也会派人去请人、劝人。你可以现在就替这一方派人去，百分数是成功的可能。每去一趟要花一点钱；没有成功的话，三年之内不能再找同一个人。</p>${last ? `<div class="res">${last}</div>` : ''}${part('在野的人', B)}${part('别人的部下', A)}${L.length ? '' : '<p class="mut">现在没有合适的人。手下的人多了，或者有哪一方灭亡，就会有新的人选。</p>'}`; };
  d.addEventListener('click', e => { const p = e.target.closest('[data-p]'); if (p) { import('./dossier.js').then(m => m.openDossier(p.dataset.p)); return; } const b = e.target.closest('[data-ask]'); if (!b || S.W !== W || !f.alive) return; const L = go(b.dataset.ask).filter(l => l.e.k === 'court'); last = L.map(l => `<p>${rich(l.x.t, ctx)}</p>${l.x.x?.length ? `<p class="mut">${rich(l.x.x, ctx)}</p>` : ''}`).join('') || '<p>没有派成。</p>'; draw(); d.scrollTop = 0; });
  draw();
}
