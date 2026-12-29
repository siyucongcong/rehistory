// 自由布子：选年代、选疆场、点图圈地、定都、配班底，全在左栏；要看档案或选人，自左栏向右再展开一层
import { W, nameAt, nodeOf, dist } from './world.js';
import { TH, THN, zoneOf, stateOf, subOf, landOf, annalsOf, ERA_IDX } from './theatre.js';
import { S, P, colorOf, chars, ownMap, render, paintMap, side, save, mapv, newSeed, reset, goto, preset, followBtn } from './sandbox.js';
import { db, search, gen } from './data.js'; import { openDossier, pickPerson } from './dossier.js';
import { yr } from './text.js'; import { landRows, landSheet, landBtn, estateRow, ren, estate } from './landcard.js'; import { popOf } from './land.js';
import { $, esc, fseal, pdot, icon, seg, toast, sheet, tagsOf } from './ui.js'; import { vput, vshow } from './vlist.js';
import { wildBox, clickWild, kith, whyOf } from './social.js';
import { diff, removed } from './sync.js'; import { armed, armHint, clickTray, disarm, place, toWait, unwait } from './tray.js';

/** 一局最多几位：自己布局时 16 位；从历史搬来的，有多少国家放多少 */
export const MAXF = 16, maxF = () => S.sync ? 400 : MAXF, CAMPS = ['甲方', '乙方', '丙方']; const TEAM = 6;
export const nm = i => N(i).n, inZone = i => !S.zone || S.zone.has(i);
/** 这一方怎么称呼：从历史搬来的用国名 */
export const call = f => f?.nation || P(f?.id)?.n || '';
const N = i => nameAt(i, S.node), era = () => ERA_IDX(S.node), cap1 = f => [f.at, ...f.ex];
export const yearN = y => yr(y).replace(/^公元(?!前)/, y < 1000 ? '公元' : '');

// —— 改动与撤销 ——
const past = []; export const shot = o => JSON.stringify({ f: S.facs, t: S.title, z: S.zone ? [...S.zone] : 0, th: S.th, y: S.node, q: S.q, r: S.free, w: S.wait, ...(o ? { o: S.o } : {}) });
/** 改动之前记一笔，以便撤销 */
export const mark = () => { const z = shot(); if (past[past.length - 1] !== z) past.push(z); if (past.length > 60) past.shift(); };
export function undo() { const z = past.pop(); if (!z) return; const o = JSON.parse(z); S.facs = o.f; S.title = o.t; S.th = o.th; S.zone = o.z ? new Set(o.z) : null; S.node = o.y; S.q = o.q || ''; S.free = o.r || []; S.wait = o.w || []; if (o.o) S.o = o.o; if (S.selF >= S.facs.length) S.selF = null; S.odds = S.odds && { ...S.odds, old: true }; save(); render(); }
export const forget = () => { past.length = 0; };
/** 整局换掉之后，把原来那一局放回“撤销”里 */
export const recall = z => { if (z) past.push(z); };
export const touch = () => { S.odds = S.odds && { ...S.odds, old: true }; if (S.title && !S.title.endsWith('（已修改）')) S.title += '（已修改）'; save(); render(); };

// —— 班底 ——
const worth = q => Math.max(gen(q), q.abi[3], q.abi[2] - 4), taken = but => { const s = new Set([...S.free, ...S.wait]); S.facs.forEach((f, i) => { s.add(f.id); if (i !== but) for (const t of f.tm) s.add(t); }); return s; };
/** 这个人改投别处之前，先从原来的班底、在野或待放置的名单里去掉 */
const join = id => { for (const g of S.facs) g.tm = g.tm.filter(x => x !== id); S.free = S.free.filter(x => x !== id); S.wait = S.wait.filter(x => x !== id); };
/** 史上随其共事者，择其最能者若干 */
export function defTeam(id, used = taken(), y = null) { return (db.team.get(id) || []).map(P).filter(q => q && !used.has(q.id) && (y == null || (q.y[0] + 15 <= y && q.y[1] >= y))).sort((a, b) => worth(b) - worth(a)).slice(0, TEAM).map(q => q.id); }
const chip = (id, rm) => { const q = P(id); return q ? `<span class="tc"><button data-p="${esc(id)}">${pdot(q)}${esc(q.n)}</button>${rm ? `<button class="rm" data-rm="${esc(id)}" aria-label="把${esc(q.n)}移出班底">${icon('x')}</button>` : ''}</span>` : ''; };
function teamRow(f, i, on) { const L = f.tm.filter(P), few = on ? L : L.slice(0, 5); return `<div class="tm"><span class="lb">班底</span>${few.map(id => chip(id, on)).join('')}${L.length > few.length ? `<button class="tc more1" data-f="${i}">还有 ${L.length - few.length} 人</button>` : ''}<button class="tc plus" data-team="${i}" aria-label="给${esc(call(f))}添加班底" title="添加班底">${icon('plus')}${L.length ? '' : '添加'}</button></div>`; }
function pickTeam(i) {
  const f = S.facs[i], p = P(f.id), hist = (db.team.get(f.id) || []).filter(id => !S.facs.some(g => g.id === id)).sort((a, b) => worth(P(b)) - worth(P(a))); mark(); const all = [f.id, ...f.tm];
  pickPerson({ title: `${p.n}的班底`, hint: '点一下加入班底，再点一下移出，可以连续选多人。班底从开局起就为这位君主效力。', not: S.facs.map(g => g.id), first: [{ h: p.fic ? '原著里跟随过的人' : '历史上共事过的人', ids: hist }, { h: '有交情的人', ids: kith(all, { king: false }).map(o => o.id).filter(id => !hist.includes(id)).slice(0, 24) }], why: whyOf(all),
    has: id => { const k = S.facs.findIndex(g => g.tm.includes(id)); return k < 0 ? S.free.includes(id) ? '现在在野' : '' : S.facs[k] === f ? '已加入' : `在${call(S.facs[k])}手下`; },
    on: q => { if (!S.facs.includes(f)) return; if (f.tm.includes(q.id)) f.tm = f.tm.filter(x => x !== q.id); else { join(q.id); f.tm.push(q.id); } touch(); } });
}

// —— 属地 ——
const UN = [['cell', '一个州'], ['sub', '整个省区'], ['land', '整个国家']], unit = (i, u = S.unit) => (u === 'sub' ? subOf(i, S.node) : u === 'land' ? landOf(i, S.node) : [i]).filter(inZone);
const owner = i => ownMap()[i];
/** 将诸州划归某方；他方之都不动。返回所增、所阻 */
function give(k, L) { const f = S.facs[k], own = ownMap(); let n = 0; const no = []; for (const j of L) { const o = own[j]; if (o === k) continue; if (o >= 0) { const g = S.facs[o]; if (g.at === j) { no.push(o); continue; } g.ex = g.ex.filter(x => x !== j); } f.ex.push(j); n++; } return { n, no }; }
const cut = (k, L) => { const f = S.facs[k], z = new Set(L), n = f.ex.length; f.ex = f.ex.filter(j => !z.has(j)); return n - f.ex.length; };
/** 迁都：属地之内则易其都，图外新州则徙往；原只一城者弃旧城 */
function seat(k, i) { const f = S.facs[k]; if (f.at === i) return; const o = owner(i), old = f.at; if (o >= 0 && o !== k) S.facs[o].ex = S.facs[o].ex.filter(x => x !== i); const many = f.ex.length > 0; f.ex = f.ex.filter(x => x !== i); if (many) f.ex.push(old); f.at = i; }
/** 换人：选棋盘上的另一位则两人对调，选别人则由新人接手原来的领地 */
export async function swapFac(k) {
  const f = S.facs[k], p = P(f?.id); if (!p) return; const many = S.facs.length > 1;
  const q = await pickPerson({ title: `把${p.n}换成谁？`, role: '君', not: [f.id], hint: many ? '选地图上的另一位君主，两人就对调位置；选其他人，就由新人接手这片领地。班底跟着各自的君主走。' : '新选的人会接手这片领地，并带上自己的班底。', first: many ? [{ h: '和地图上的君主对调', ids: S.facs.filter(g => g !== f).map(g => g.id) }] : [], say: id => { const g = S.facs.find(z => z.id === id); return g ? `现在${nm(g.at)}` : ''; } });
  if (!q || S.facs[k] !== f) return; mark(); const g = S.facs.find(z => z.id === q.id);
  if (g) { for (const x of ['id', 'tm', 'age']) [f[x], g[x]] = [g[x], f[x]]; toast(`${p.n}和${q.n}对调了位置`); }
  else { join(q.id); f.id = q.id; f.age = 0; f.tm = []; f.tm = defTeam(q.id); toast(`${q.n}接替${p.n}，据守${nm(f.at)}`); } S.selF = k; touch();
}
export function dragSeal(f, i) {
  const k = f.i, F = S.facs[k]; if (!F || F.at === i) return; if (!inZone(i)) { toast('这个州不在地图范围内'); return; } const o = owner(i); mark();
  if (o >= 0 && o !== k && S.facs[o].at === i) { const G = S.facs[o]; [F.at, G.at] = [G.at, F.at]; [F.ex, G.ex] = [G.ex, F.ex]; toast(`${call(F)}和${call(G)}交换了领地`); } else { seat(k, i); toast(`${call(F)}把首都迁到${nm(i)}`); } touch();
}
/** 点图：已选一方则增减其地；未选则选其主，或看此州 */
export function tapFree(i, s, p, e) {
  if (S.zonePick) { const L = subOrCell(i); const all = L.every(j => S.zone.has(j)); for (const j of L) if (all) S.zone.delete(j); else S.zone.add(j); save(); render(); return; }
  if (armed()) { place(armed(), i); return; } const o = owner(i), k = S.selF; if (s && s.i !== k) { pick(s.i); return; } if (s && s.i === k) { pick(null); return; }
  if (k == null) { if (o >= 0) { pick(o); return; } S.sel = S.sel === i ? null : i; paintMap(); popFree(); return; }
  const f = S.facs[k], L = e?.shiftKey ? unit(i, 'land') : unit(i), seats = new Set(S.facs.map(g => g.at)), have = L.filter(j => !seats.has(j)), mine = o === k && have.length > 0 && have.every(j => f.ex.includes(j)); if (L.length === 1 && i === f.at) { toast(`${nm(i)}是${call(f)}的首都。要迁都，把印章拖到别的州`); return; }
  mark(); if (mine) { const n = cut(k, L); if (n) toast(`${call(f)}让出${n > 1 ? ` ${n} 个州` : nm(i)}`); } else { const { n, no } = give(k, L); if (!n) { past.pop(); if (no.length) toast(`${nm(S.facs[no[0]].at)}是${call(S.facs[no[0]])}的首都，不能直接划走`); return; } if (n > 1) toast(`${call(f)}增加了 ${n} 个州${no.length ? '，其他君主的首都不能划走' : ''}`); } touch();
}
const subOrCell = i => S.unit === 'cell' ? [i] : S.unit === 'sub' ? subOf(i, S.node) : landOf(i, S.node);
export function pick(k) { disarm(); S.selF = k; S.sel = null; paintMap(); side(); popFree(); if (k != null) { vshow('fl', k); const c = $(`.fc[data-i="${k}"]`); c?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } }
/** 指向：当时之名、所隶、所属之国、今名 */
export function hoverFree(i, e) {
  const a = N(i), st = stateOf(i, S.node), o = owner(i), now = W.p[i] && nameAt(i, 2026), k = S.selF; let t = `<b>${esc(a.n)}</b>`; if (a.none) t += '<span>当时的名称已不可考，用今天的地名代替</span>'; t += `<span>${[st ? st.n : '', a.s && a.s !== st?.n ? a.s : ''].filter(Boolean).map(esc).join(' · ') || '没有政权管辖'}</span>`; if (!a.none && now && now.n !== a.n) t += `<span>今天的${esc(now.n)}</span>`; if (o >= 0) t += `<span class="hv">属于${esc(call(S.facs[o]))}</span>`;
  if (armed() && !S.zonePick) return { html: t + armHint(i), hot: new Set(inZone(i) ? [i] : []) }; if (!inZone(i) && !S.zonePick) return t; const u = S.zonePick ? subOrCell(i) : k != null ? e?.shiftKey ? unit(i, 'land') : unit(i) : [i]; return { html: t, hot: new Set(u) };
}
/** 地 → 标签：少则逐州，多则并作政区或国 */
function landRow(f) {
  const one = (j, n, c, all) => `<span class="tc${j === f.at ? ' du' : ''}">${j === f.at && !all ? `<b>首都</b><span>${esc(n)}</span>` : `<button data-cap="${j}" title="${all ? '在地图上查看' : `把${esc(n)}设为首都`}">${esc(n)}${c > 1 ? `<small>${c} 个州</small>` : ''}</button><button class="rm" ${all ? 'data-cutg' : 'data-cut'}="${j}" aria-label="移除${esc(n)}">${icon('x')}</button>`}</span>`;
  if (f.ex.length < 16) return one(f.at, nm(f.at), 1) + f.ex.map(j => one(j, nm(j), 1)).join(''); const by = key => { const m = new Map(); for (const j of f.ex) { const [k, n] = key(j); (m.get(k) || m.set(k, { j, n, c: 0 }).get(k)).c++; } return [...m.values()].sort((a, b) => b.c - a.c); }; let G = by(j => { const st = stateOf(j, S.node)?.n || '', a = N(j); return a.s ? [st + '/' + a.s, a.s] : ['#' + j, a.n]; }); S.grp = 'sub'; if (G.length > 18) { G = by(j => { const st = stateOf(j, S.node)?.n; return st ? [st, st] : ['#' + j, nm(j)]; }); S.grp = 'land'; } return one(f.at, nm(f.at), 1) + G.slice(0, 30).map(g => one(g.j, g.n, g.c, 1)).join('') + (G.length > 30 ? `<span class="mut">还有 ${G.length - 30} 处</span>` : '');
}
/** 搜地：州名（当时名、今名）、政区、国 */
function findLand(q) {
  const k = q.trim(); if (!k) return []; const out = [], sub = new Map(), nd = nodeOf(S.node), y = S.node; if (nd) nd.st.forEach((s, j) => { if (s.n.includes(k) || window.I18N?.has(s.n, k)) { const L = []; nd.own.forEach((o, i) => { if (o === j && inZone(i)) L.push(i); }); if (L.length) out.push({ r: s.n === k ? 0 : 2, t: '国家', n: s.n, d: `${L.length} 个州`, L }); } });
  for (const p of W.p) { if (!inZone(p.i)) continue; const a = nameAt(p.i, y), st = stateOf(p.i, y); if (a.s && (a.s.includes(k) || window.I18N?.has(a.s, k))) { const z = (st?.n || '') + '/' + a.s; let o = sub.get(z); if (!o) sub.set(z, o = { r: a.s === k ? 1 : 3, t: '省区', n: a.s, d: st?.n || '', L: [] }); o.L.push(p.i); } const now = nameAt(p.i, 2026).n; if (a.n.includes(k) || now.includes(k) || window.I18N?.has(a.n, k) || window.I18N?.has(now, k)) out.push({ r: a.n === k ? .5 : a.n.startsWith(k) ? 1.5 : now === k ? 1.6 : 3.5, t: '州', n: a.n, d: [st?.n, now !== a.n ? '今天的' + now : ''].filter(Boolean).join(' · '), L: [p.i] }); } return [...out, ...[...sub.values()].filter(o => o.L.length > 1)].sort((a, b) => a.r - b.r || b.L.length - a.L.length).slice(0, 8);
}
let hits = [];
export function typed(t) { if (t.id !== 'fe-q') return; hits = findLand(t.value); const el = $('#fe-s'); el.hidden = !t.value.trim(); el.innerHTML = hits.length ? hits.map((h, i) => `<button data-hit="${i}"><i>${h.t}</i><b>${esc(h.n)}</b><small>${esc(h.t === '省区' ? [h.d, h.L.length + ' 个州'].filter(Boolean).join(' · ') : h.d)}</small></button>`).join('') : `<p class="mut">${esc(yearN(S.node))}的地图上没有这个名字。</p>`; }
function take(h) { const k = S.selF; if (k == null || !h) return; mark(); const { n, no } = give(k, h.L); if (!n) { past.pop(); toast(no.length ? `${h.n}是别人的首都，不能划走` : `${h.n}已经在领地里了`); return; } mapv().go(h.L, 500); touch(); toast(`${call(S.facs[k])}增加了${n > 1 ? `${h.n}（${n} 个州）` : h.n}`); }

// —— 诸侯卡 ——
/** 把选中的君主编入某个阵营 */
export function setCamp(v) { const f = S.facs[S.selF]; if (!f) return; mark(); if (v === '') delete f.camp; else f.camp = +v; touch(); }
function card(f, i, ch) {
  const p = P(f.id), on = S.selF === i, n = f.ex.length + 1; if (!p) return '';
  return `<li class="fc${on ? ' on' : ''}" data-i="${i}"><div class="fh"><button class="fr" data-f="${i}" aria-expanded="${on}">${fseal(f.id, ch[i], colorOf(i))}<span class="nm"><b>${esc(call(f))}${f.camp != null ? `<em class="cp c${f.camp}">${CAMPS[f.camp]}</em>` : ''}${S.sync && diff(S.sync, f) ? '<em class="wt">已改动</em>' : ''}</b><small title="首都 ${esc(nm(f.at))}">${f.nation ? `<i>${p.tmp === 2 ? '君主失载' : esc(p.n)}</i>` : ''}<i>${esc(nm(f.at))}</i>${n > 1 ? `<i>${n} 个州</i>` : ''}<i>${ren(estate(cap1(f), S.node).pop)}</i></small></span></button><button class="ib" data-swap="${i}" aria-label="把${esc(p.n)}换成别人" title="换人">${icon('who')}</button>${p.fake ? '' : `<button class="ib" data-p="${esc(f.id)}" aria-label="查看${esc(p.n)}的档案" title="查看档案">${icon('book')}</button>`}<button class="ib" data-del="${i}" aria-label="移除${esc(call(f))}" title="移除">${icon('bin')}</button></div>${p.fake ? '' : tagsOf(p)}${S.sync && !on && !f.tm.length ? '' : teamRow(f, i, on)}${on ? `<div class="fe">${estateRow(cap1(f), S.node)}${(b => b && `<div class="acts">${b}</div>`)(followBtn(i))}<div class="ln un"><span class="lb">领地</span><span class="mut">点地图增减，每次选</span>${seg('unit', UN, S.unit)}</div><div class="lands">${landRow(f)}</div><label class="sr" for="fe-q">搜索地名、省区或国家，加入领地</label><input id="fe-q" type="search" placeholder="搜索地名、省区或国家，加入领地" autocomplete="off"><div class="sg" id="fe-s" hidden></div><label class="ln"><span class="lb">开局年龄</span><input id="fe-age" type="number" min="16" max="80" inputmode="numeric" placeholder="默认" value="${f.age || ''}"></label><div class="ln"><span class="lb">阵营</span>${seg('camp', [['', '独立'], ...CAMPS.map((n, k) => [String(k), n])], f.camp == null ? '' : String(f.camp))}</div><p class="mut">同一阵营的君主互不攻打、一起作战；一方占到足够的人口，就算整个阵营获胜。</p></div>` : ''}</li>`;
}

// —— 年代与疆场 ——
const node = () => nodeOf(S.node);
export function eraBox() {
  const L = W.nodes, k = Math.max(0, L.findIndex(n => n.y === S.node)), n = L[k]; if (!n) return '';
  return `<section class="era"><div class="eh"><button class="ib" data-a="era-" aria-label="上一个年代"${k ? '' : ' disabled'}>${icon('left')}</button><button class="ey" data-a="nodes" title="查看所有年代"><b>${esc(yearN(n.y))}</b><span>${esc(n.t)}</span></button><button class="ib" data-a="era+" aria-label="下一个年代"${k < L.length - 1 ? '' : ' disabled'}>${icon('right')}</button></div><input type="range" id="s-era" class="erar" min="0" max="${L.length - 1}" step="1" value="${k}" aria-label="地图的年代" aria-valuetext="${esc(yearN(n.y) + '，' + n.t)}" style="--v:${L.length > 1 ? k / (L.length - 1) * 100 : 0}%"><div class="et"><span>${esc(yearN(L[0].y))}</span><span>${esc(yearN(L[L.length - 1].y))}</span></div><p class="ed">${esc(n.d || '')}</p></section>`;
}
export const thBox = () => `<label class="fld key">地图范围<select id="s-th">${TH.map(([g, L]) => `<optgroup label="${g}">${L.map(([k, n]) => `<option value="${k}"${S.th === k ? ' selected' : ''}>${n}</option>`).join('')}</optgroup>`).join('')}<option value="self"${S.th === 'self' ? ' selected' : ''}>自己圈选</option></select></label>${S.zonePick ? `<div class="zp"><p>点地图圈入，再点一次去掉。</p>${seg('unit', UN, S.unit)}<button class="pri" data-a="zoneok">确定（${S.zone?.size || 0} 个州）</button></div>` : ''}`;
/** 换一年之图：诸侯之地不动，地名与列国随之而换 */
export function setNode(y) { if (S.sync) { toast('这是从历史搬来的布局，要换年代请先回到时间轴'); return; } if (!nodeOf(y) || S.node === y) return; mark(); S.node = y; S.odds = S.odds && { ...S.odds, old: true }; save(); render(); }
export function eraStep(d) { const L = W.nodes, k = L.findIndex(n => n.y === S.node) + d; if (L[k]) setNode(L[k].y); }
/** 拖动年代轴时先换文字，停住再换图 */
let et = 0; export function eraDrag(t) { const n = W.nodes[+t.value]; if (!n) return; t.style.setProperty('--v', +t.value / (W.nodes.length - 1) * 100 + '%'); const b = $('.ey'); if (b) b.innerHTML = `<b>${esc(yearN(n.y))}</b><span>${esc(n.t)}</span>`; const d = $('.era .ed'); if (d) d.textContent = n.d || ''; clearTimeout(et); et = setTimeout(() => setNode(n.y), 160); }
export function nodesSheet() {
  const row = n => `<button data-y="${n.y}" aria-pressed="${n.y === S.node}"><b>${esc(yearN(n.y))}</b><span><strong>${esc(n.t)}</strong><small>${esc(n.d)}</small></span></button>`; const d = sheet(`<h2>选择哪一年的地图</h2><p class="mut">每个年份都有当时的地名和各国疆界。换年份以后，已经放好的君主仍在原地。</p><div class="nds">${W.nodes.slice().reverse().map(row).join('')}</div>`, { label: '选择哪一年的地图' }); d.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'center' });
  d.addEventListener('click', e => { const b = e.target.closest('[data-y]'); if (!b) return; setNode(+b.dataset.y); d.querySelectorAll('[data-y]').forEach(x => x.setAttribute('aria-pressed', x === b)); if (d.tagName === 'DIALOG') d.close(); });
}
export function setTh(k) {
  mark(); S.zonePick = k === 'self'; S.th = k; S.zone = k === 'self' ? new Set(S.zone || []) : zoneOf(k); if (!S.zonePick) prune(); touch(); goto();
}
/** 疆场之外者撤下 */
function prune() { if (!S.zone) return; const n = S.facs.length; S.facs = S.facs.filter(f => S.zone.has(f.at)).map(f => ({ ...f, ex: f.ex.filter(j => S.zone.has(j)) })); S.selF = S.sel = null; if (S.facs.length < n) toast(`有 ${n - S.facs.length} 位君主不在地图范围内，已移除；点“撤销”可以找回`); }
export function zoneDone() { if ((S.zone?.size || 0) < 3) { toast('地图范围至少要有 3 个州'); return; } S.zonePick = false; prune(); touch(); goto(); }

// —— 添人与诸局 ——
/** 某人宜置何州：近其籍贯之空州，图外则取人烟稠密而远于他方处 */
export function spot(p) { const own = ownMap(), ok = W.p.filter(q => own[q.i] < 0 && inZone(q.i)); if (!ok.length) return -1; if (p?.loc) { let b = null, bd = S.zone && S.zone.size < 120 ? 9 : 16; for (const q of ok) { const d = Math.hypot((q.lon - p.loc[0]) * Math.cos(q.lat / 57.3), q.lat - p.loc[1]); if (d < bd) { bd = d; b = q; } } if (b) return b.i; } const pp = popOf(S.node); let b = ok[0], bs = -1e9; for (const q of ok) { const d = Math.min(40, ...S.facs.map(f => dist(f.at, q.i))), v = d * 2 + Math.sqrt(pp[q.i]) + q.leg * 5; if (v > bs) { bs = v; b = q; } } return b.i; }
/** 落子：不记撤销、不重画 */
export function put(id, i) { join(id); const o = owner(i); if (o >= 0) S.facs[o].ex = S.facs[o].ex.filter(x => x !== i); S.facs.push({ id, at: i, ex: [], age: 0, tm: defTeam(id) }); S.selF = S.facs.length - 1; S.sel = null; }
export function addFac(id, at = null, quiet) {
  const p = P(id); if (!p) return false; if (S.facs.some(f => f.id === id)) { toast(`${p.n}已经在地图上了`); return false; } if (S.facs.length >= maxF()) { toast(`一局最多放 ${maxF()} 位君主`); return false; } const i = at ?? spot(p); if (i < 0) { toast('地图范围内已经没有空着的州'); return false; }
  mark(); put(id, i); touch(); if (!quiet) toast(`${p.n}从${nm(i)}起步；点地图可以继续添加领地`); return true;
}
/** 从名单里添人：先进“待放置”，由用户自己拖到地图上 */
export function addMany() { pickPerson({ title: '添加君主', role: '君', hint: '点一下先放进地图边上的“待放置”，再从那里拖到想要的州；再点一下移除。可以连续选多位。', has: id => { const f = S.facs.find(g => g.id === id); return f ? `在${nm(f.at)}` : S.wait.includes(id) ? '待放置' : ''; }, on: p => { const k = S.facs.findIndex(f => f.id === p.id); if (k >= 0) drop(k); else if (S.wait.includes(p.id)) unwait(p.id); else toWait(p.id); } }); }
export function drop(k) { const f = S.facs[k]; if (!f) return; mark(); S.facs.splice(k, 1); S.selF = S.selF === k ? null : S.selF > k ? S.selF - 1 : S.selF; touch(); toast(`已移除${call(f) || ''}`); }
/** 整局重布以后，已经上图的不再待放置 */
const unlist = () => { S.wait = S.wait.filter(id => !S.facs.some(f => f.id === id)); };
/** 当年列国之君，库中所收者几位 */
const kings = () => { const nd = node(), K = new Set(); nd?.own.forEach((o, i) => { const s = o >= 0 && inZone(i) ? nd.st[o] : null; if (s && s.kid && !s.tribe && P(s.kid)) K.add(s.kid); }); return K.size; };
/** 依当年列国布子：库中有其君者各据本国 */
export function real() {
  const nd = node(); if (!nd) return; const A = nd.st.map(() => []); nd.own.forEach((o, i) => { if (o >= 0 && inZone(i)) A[o].push(i); }); const pp = popOf(S.node), F = new Map(); nd.st.forEach((s, j) => { if (!s.kid || !P(s.kid) || s.tribe || !A[j].length) return; const z = F.get(s.kid); if (z) z.L.push(...A[j]); else F.set(s.kid, { id: s.kid, at: A[j].includes(s.cap) ? s.cap : A[j][0], L: A[j].slice(), n: s.n }); });
  const L = [...F.values()].map(f => ({ ...f, v: f.L.reduce((a, i) => a + pp[i], 0) })).sort((a, b) => b.v - a.v).slice(0, maxF()); if (L.length < 2) { toast(S.node >= 1960 ? '这一年各国的领导人大多还在世，资料库不收录在世人物，请自己添加君主' : '这一年这片地图上，资料库里收录的君主不到 2 位'); return; }
  mark(); S.facs = []; S.free = []; for (const f of L) S.facs.push({ id: f.id, at: f.at, ex: f.L.filter(i => i !== f.at), age: 0, tm: [] }); unlist(); for (const f of S.facs) f.tm = defTeam(f.id, taken(), S.node); S.o = { ...S.o, age: '' }; S.title = `${node().t}`; S.q = `${yearN(S.node)}的各国君主，各自占据本国领土。`; S.selF = S.sel = null; S.odds = null; S.seed = newSeed(); save(); render(); toast(`${L.length} 位君主已经就位；把一枚印章拖到另一枚上，就能交换两人的领地`);
}
export function shuffle() {
  const pp = popOf(S.node), pool = search('', { role: '君', src: '真' }).slice(0, 420), all = W.p.filter(q => inZone(q.i) && pp[q.i] > .2), wide = all.filter(q => W.touch[q.i].filter(inZone).length > 1 && pp[q.i] > 1.5), free = wide.length > 11 ? wide : all, n = Math.max(2, Math.min(5 + Math.floor(Math.random() * 4), Math.floor(free.length / 3))), ids = new Set(); while (ids.size < n) ids.add(pool[Math.floor(Math.random() * pool.length)].id); mark(); S.facs = []; S.free = [];
  for (const id of ids) { let b = null, bs = -1; for (let k = 0; k < 16; k++) { const q = free[Math.floor(Math.random() * free.length)], own = ownMap(); if (own[q.i] >= 0) continue; const d = Math.min(60, ...S.facs.map(f => dist(f.at, q.i))) + Math.sqrt(pp[q.i]) * .5; if (d > bs) { bs = d; b = q; } } if (!b) continue; const own = ownMap(), near = W.adj[b.i].map(z => z.to).filter(j => own[j] < 0 && inZone(j)), k = Math.floor(Math.random() * 3); S.facs.push({ id, at: b.i, ex: near.slice(0, k), age: 0, tm: [] }); } unlist(); for (const f of S.facs) f.tm = defTeam(f.id); S.title = '随机开局'; S.q = ''; S.odds = null; S.selF = S.sel = null; S.seed = newSeed(); save(); render();
}

// —— 州郡小卡与沿革 ——
export function popFree() {
  const el = $('#s-pop'), i = S.sel; if (S.phase !== 'set' || S.mode !== 'free' || i == null) { if (S.phase === 'set') el.hidden = true; return; } const a = N(i), st = stateOf(i, S.node), now = nameAt(i, 2026);
  el.innerHTML = `<button class="shut" data-a="unpop" aria-label="关闭">${icon('x')}</button><h4>${esc(a.n)}<span>${st ? `<i style="background:${st.c}"></i>${esc(st.n)}${st.king ? `，君主${st.kid ? `<button class="rp" data-p="${esc(st.kid)}">${esc(st.king)}</button>` : esc(st.king)}` : ''}` : '没有政权管辖'}</span></h4><p>${[a.none ? '当时的名称已不可考，用今天的地名代替' : a.s && a.s !== st?.n ? '属于' + esc(a.s) : '', !a.none && now.n !== a.n ? '今天的' + esc(now.n) : '', a.q ? '名称有争议' : ''].filter(Boolean).join('，') || esc(now.n)}。</p>${landRows(i, S.node)}${st?.note ? `<p class="mut">${esc(st.note)}。</p>` : ''}<div class="acts">${inZone(i) ? `<button data-at="${i}">${icon('flag')}在这里放一位君主</button>` : ''}${landBtn(i)}<button data-place="${i}">${icon('list')}查看历代地名</button></div>`; el.hidden = false;
}
export async function foundAt(i) { const p = await pickPerson({ title: `谁来占据${nm(i)}？`, not: S.facs.map(f => f.id), first: [{ h: '待放置', ids: S.wait.slice() }] }); if (p) addFac(p.id, i); }
export function placeSheet(i) {
  const L = annalsOf(i).reverse(), now = nameAt(i, 2026); const d = sheet(`<h2>${esc(now.n)}的历代地名</h2><p class="mut">${now.s ? esc(now.s) + '。' : ''}点一个年份，可以切换到那一年的地图。</p><ol class="pls">${L.map(x => `<li><button data-y="${x.z}" aria-pressed="${S.node >= x.y && S.node <= x.z}"><b>${esc(yearN(x.y))}${x.z !== x.y ? `<small>至${esc(yearN(x.z))}</small>` : ''}</b><span><strong${x.none ? ' class="mut"' : ''}>${x.none ? '名称不可考' : esc(x.n) + (x.q ? '（有争议）' : '')}</strong><small>${x.st ? `<i style="background:${x.st.c}"></i>${esc(x.st.n)}` : '没有政权管辖'}${x.s && x.s !== x.st?.n ? ` · ${esc(x.s)}` : ''}</small></span></button></li>`).join('')}</ol>`, { label: `${now.n}的历代地名` });
  d.addEventListener('click', e => { const b = e.target.closest('[data-y]'); if (!b) return; setNode(+b.dataset.y); d.querySelectorAll('[data-y]').forEach(x => x.setAttribute('aria-pressed', x === b)); if (d.tagName === 'DIALOG') d.close(); });
}

// —— 左栏 ——
/** 从历史搬来的布局：改动了多少 */
const edits = () => { const n = S.facs.filter(f => diff(S.sync, f)).length + removed(S.sync, S.facs).length; return n ? `改动了 ${n} 个国家，其余和史实一致` : '和史实一致，可以随意改动'; };
const syncBox = () => { const R = removed(S.sync, S.facs); return `<button class="topast" data-a="topast">${icon('left')}回到时间轴</button><p class="mut hint">这是${yr(S.node)}的真实局面。换君主、划领地、迁都、加人、删掉一个国家都可以。开始推演以后，没有改动过的国家照史实行事，被牵动以后才由强弱决定成败。</p>${R.length ? `<p class="mut hint">已移除：${R.slice(0, 6).map(f => esc(f.nation)).join('、')}${R.length > 6 ? `等 ${R.length} 国` : ''}。</p>` : ''}${edits().startsWith('改') ? `<div class="qk"><button data-a="resync">${icon('undo')}恢复史实</button></div>` : ''}`; };
export function sideFree(rules) {
  const ch = chars(); return `<button class="pickw" data-a="pres"><span class="nm"><b>${esc(S.title || '自由编排')}</b><small>${esc(S.sync ? edits() : S.q || '自己选君主、划领地')}</small></span>${icon('more')}</button>${S.sync ? syncBox() : eraBox() + thBox()}<h2 class="hd">${S.sync ? '各国' : '君主'}<small>${S.facs.length ? S.facs.length + (S.sync ? ' 国' : ' 位') : S.wait.length ? '' : '还没有人'}${S.wait.length ? `${S.facs.length ? '，另有' : ''} ${S.wait.length} 位待放置` : ''}</small>${past.length ? `<button data-a="undo">${icon('undo')}撤销</button>` : ''}</h2><div class="qk">${S.sync ? '' : `${kings() > 1 ? '<button data-a="real">按当年各国</button>' : ''}<button data-a="rand">${icon('dice')}随机</button>${S.facs.length || S.wait.length ? '<button data-a="clear">清空</button>' : ''}`}</div>
  ${vput('fl', S.facs, (f, i) => card(f, i, ch), { tag: 'ul', cls: 'fl', est: 118, size: 12 })}<button class="add" data-a="add">${icon('plus')}添加君主</button><p class="mut hint">${S.selF != null ? `已选中${esc(call(S.facs[S.selF]))}：点地图增减领地，拖动印章迁都；按住 Shift 点，一次选中整个国家。点海面或按 Esc 取消选中。` : '点地图上的印章或左边的名字，就能选中一位君主；点空白的州，可以查看当地情况，并在那里放一位君主。'}</p>${wildBox()}${rules()}<div class="acts"><button data-a="code">复制存档码</button><button data-a="paste">读取存档码</button></div>`;
}
/** 左栏之点选；已处置则返回真 */
export function clickFree(b, d) {
  if (clickTray(d) || clickWild(d, { mark, touch })) return true; if (d.team != null) { pickTeam(+d.team); return true; } if (d.swap != null) { swapFac(+d.swap); return true; } if (d.rm) { const f = S.facs[S.selF]; if (f) { mark(); f.tm = f.tm.filter(x => x !== d.rm); touch(); } return true; } if (d.del != null) { drop(+d.del); return true; } if (d.hit != null) { take(hits[+d.hit]); return true; }
  if (d.cut != null) { mark(); cut(S.selF, [+d.cut]); touch(); return true; } if (d.cutg != null) { mark(); cut(S.selF, S.grp === 'land' ? landOf(+d.cutg, S.node) : subOf(+d.cutg, S.node)); touch(); return true; } if (d.cap != null) { const f = S.facs[S.selF]; if (f.ex.length >= 16) mapv().go(b.querySelector('small') ? (S.grp === 'land' ? landOf : subOf)(+d.cap, S.node) : [+d.cap], 500); else { mark(); seat(S.selF, +d.cap); touch(); toast(`${call(f)}把首都迁到${nm(+d.cap)}`); } return true; }
  if (d.land != null) { landSheet(+d.land, S.node); return true; } if (d.at != null) { foundAt(+d.at); return true; } if (d.place != null) { placeSheet(+d.place); return true; } if (d.f != null) { const k = +d.f; pick(S.selF === k ? null : k); if (S.selF != null && !seen(S.facs[k])) mapv().go(cap1(S.facs[k]), 500); return true; }
  switch (d.a) { case 'era-': eraStep(-1); return true; case 'era+': eraStep(1); return true; case 'nodes': nodesSheet(); return true; case 'undo': undo(); return true; case 'real': real(); return true; case 'rand': shuffle(); return true; case 'add': addMany(); return true; case 'zoneok': zoneDone(); return true; case 'clear': mark(); S.facs = []; S.free = []; S.wait = []; S.title = '自由编排'; S.q = ''; S.odds = null; S.selF = S.sel = null; save(); render(); return true; } return false;
}
/** 此方之都是否已在视野之内 */
export const seen = f => { const m = mapv(), [x, y] = m.scr(f.at), [L, R] = m.free(); return x > L + 30 && y > 30 && x < m.w - R - 30 && y < m.h - 30; };
export function changeFree(t) { if (t.id === 's-th') { setTh(t.value); return true; } if (t.id === 'fe-age') { const n = +t.value; mark(); S.facs[S.selF].age = n >= 14 && n <= 90 ? n : 0; touch(); return true; } return t.id === 's-era' || t.id === 'fe-q'; }
