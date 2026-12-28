// 总装：载入数据、目录切换、各页联动。主页不等数据，先看得见；人物和地图随后在后台取
import { db, load, add, edit } from './data.js';
import { homeShow, settled } from './home.js';
import { mountSand, addToSand, openWar, openPre, midway, inWar, freeMode, openSync, pause, redraw, resize } from './sandbox.js';
import { mountPast, openPast, pausePast, resizePast, refreshPast } from './past.js';
import { mountPeople, mountCode, mountPoly, mountNotes, people } from './library.js';
import { setHooks } from './dossier.js';
import { tourSetup, tourIn, tourCase } from './tour.js';
import { ready, essay, summon } from './summon.js';
import { $, $$, esc, toast, store, sheet, closeSheets, presize } from './ui.js';
import { BYTES } from './meta.js';

const VIEWS = { home: 1, sand: 0, people: 0, code: 0, poly: 0, notes: 0 }, sandHooks = { people: take, past: (y, at) => { swap('past'); if (y) openPast({ ...at, y }); } };
/** 存档码中附带的自创人物与改过的能力值 */
function take(list) { let k = 0; const num = (a, n) => Array.isArray(a) && a.length === n && a.every(v => Number.isFinite(v) && v >= 0 && v <= 100); for (const p of (Array.isArray(list) ? list : []).slice(0, 24)) { if (!num(p?.abi, 8) || !num(p?.per, 4) || typeof p.id !== 'string') continue; if (p.n) { if (db.map.get(p.id) && !db.map.get(p.id).own) continue; if (!Array.isArray(p.y) || !Array.isArray(p.r) || !['君', '将', '谋', '臣'].includes(p.role)) continue; add({ ...p, n: String(p.n).slice(0, 12), st: String(p.st || '自创').slice(0, 10), tr: (p.tr || []).filter(t => typeof t === 'string').slice(0, 5), ref: Array.isArray(p.ref) ? p.ref : [] }); k++; } else if (db.map.has(p.id)) { edit(p.id, { abi: p.abi, per: p.per }); k++; } } if (k) toast(`存档码里带有 ${k} 位自己创建或修改过的人物，已经一起导入`); }

/** 沙盘页的两种模式各占一块：自由编排（连同战局推演）与回顾历史，用到才建 */
const made = {}; let mode = store.get('sandtab', 'free');
function swap(k) { mode = k; store.set('sandtab', k); const [a, b] = $('#v-sand').children; a.hidden = k !== 'free'; b.hidden = k !== 'past'; if (k === 'past') { if (made.free) pause(); if (!made.past) { made.past = 1; mountPast(b, { free: () => { swap('free'); if (inWar()) freeMode(); }, war: id => war(id), sync: bring }); } else resizePast(); } else { if (made.past) pausePast(); if (!made.free) { made.free = 1; mountSand(a, sandHooks); } else resize(); } tourIn(k); }
/** 把回顾历史里那一刻的世界搬进自由编排 */
const bring = async (h, o) => { const t = made.free && midway(); if (t && !await ask(t)) return; swap('free'); openSync(h, o); };
const war = async (id, sw) => { const t = made.free && midway(); if (t && !await ask(t)) return; swap('free'); openWar(id, sw); };
const M = { sand: () => swap(mode === 'past' ? 'past' : 'free'), people: mountPeople, code: mountCode, poly: el => mountPoly(el, { war: id => { go('sand'); war(id); }, reignOf: id => { go('sand'); swap('past'); openPast({ reign: id }); } }), notes: mountNotes };
const page = document.documentElement; let now = '', loaded = false;
/** 档案馆：历史人物、变法改革、王朝兴衰共用顶部一项，左侧竖排标签切换；从顶部进来回到上次看的那一页 */
const ARC = ['people', 'code', 'poly'];
/** 切到某一页；数据还没到就先显示进度，到了再打开。返回这一页有没有打开（中途去了别处则没有） */
async function show(k) {
  if (k === 'fate') { mode = 'past'; if (VIEWS.sand) swap('past'); history.replaceState(null, '', '#sand'); k = 'sand'; } if (k === 'arc') { k = ARC.includes(now) ? now : store.get('arc', 'people'); if (!ARC.includes(k)) k = 'people'; history.replaceState(null, '', '#' + k); } if (ARC.includes(k)) store.set('arc', k); if (!(k in VIEWS)) k = 'home'; now = page.dataset.v = k; closeSheets(); $$('#nav a, #arc a').forEach(a => a.getAttribute('href') === '#' + k || a.hash === '#arc' && ARC.includes(k) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); $('#nav [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  homeShow(k === 'home'); if (k === 'notes') setTimeout(() => { if (now === k) presize($$('.gtx > section')); }, 900); if (k !== 'sand') { if (made.free) pause(); pausePast(); } if (k !== 'home' && !loaded) { await data(); if (now !== k) return false; }
  for (const s of $$('.view')) s.hidden = s.id !== 'v-' + k; if (!VIEWS[k]) { VIEWS[k] = 1; try { M[k]($(`#v-${k}`).firstElementChild); } catch (e) { console.error(e); VIEWS[k] = 0; $(`#v-${k}`).firstElementChild.innerHTML = '<p class="warn pad">这一页没能打开，请刷新页面再试。</p>'; } } else if (k === 'sand') mode === 'past' ? resizePast() : resize(); return !!VIEWS[k];
}
const go = k => { if (location.hash !== '#' + k) history.replaceState(null, '', '#' + k); return show(k); };
/** 手上还有推演到一半的一局时，先问一声再换掉 */
const ask = t => new Promise(r => { let yes = false; const d = sheet(`<h2>要换成新的一局吗？</h2><p>“${esc(t)}”这一局还没有推演完。打开新的一局以后，这次推演的进度会被清掉。</p><div class="acts"><button class="pri" data-y>打开新的一局</button><button data-n autofocus>留在这一局</button></div>`, { cls: 'ask', label: '要换成新的一局吗？', modal: true }); d.addEventListener('click', e => { if (e.target.closest('[data-y]')) yes = true; if (e.target.closest('[data-y],[data-n]')) d.close(); }); d.addEventListener('close', () => r(yes)); });
/** 从主页直接打开一局：p 现成布局、w 战局（可带要对调的两位）、g 世界大战、r 历史节点（可带接手的人）、y 某一年 */
async function openCase(code) { const [k, id, x] = code.split(':'); if (k === 'f') { mode = 'free'; if (location.hash !== '#sand') history.pushState(null, '', '#sand'); if (await show('sand')) swap('free'); return; } if (location.hash !== '#sand') history.pushState(null, '', '#sand'); mode = k === 'r' || k === 'y' ? 'past' : 'free'; if (!await show('sand')) return; const t = mode === 'free' && made.free ? midway() : ''; if (t && !await ask(t)) return; tourCase(); swap(mode); if (k === 'p') openPre(+id); else if (k === 'r') openPast({ reign: id, lord: x }); else if (k === 'y') openPast({ y: +id, area: x }); else openWar(id, x?.split(',')); }

/** 人物、地图等只取一次；没取到就给出“再试一次”，点了接着取 */
let need = null; const data = () => need ??= (async () => {
  const bar = $('#boot i'), msg = $('#boot p'); for (;;) { try { await load(n => { const v = Math.min(1, n / BYTES); bar.style.width = v * 100 + '%'; msg.textContent = v < 1 ? `正在载入人物和地图，已完成${Math.round(v * 100)}%` : '正在布置沙盘…'; }); break; } catch (e) { console.error(e); msg.textContent = '人物和剧本没能载入，可能是网络断了。'; const b = document.createElement('button'); b.className = 'pri'; b.textContent = '再试一次'; $('#boot').append(b); await new Promise(r => { b.onclick = r; }); b.remove(); } }
  await new Promise(r => setTimeout(r, 20)); loaded = true; page.dataset.ok = 1; tourSetup({ open: k => { go('sand'); swap(k); }, ask: async () => { const t = made.free && midway(); return !t || ask(t); } }); $('#boot').remove(); setHooks({ sand: id => { go('sand'); swap('free'); addToSand(id); }, past: id => { go('sand'); swap('past'); openPast({ lord: id }); }, changed: () => { if (made.free) redraw(); people(); refreshPast(); } });
  ready().then(ok => { if (!ok) return; sandHooks.essay = essay; setHooks({ summon }); });
})();

function boot() {
  page.dataset.app = 1; addEventListener('hashchange', () => show(location.hash.slice(1))); $('#v-home').addEventListener('click', e => { const a = e.target.closest('[data-go]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); openCase(a.dataset.go); });
  document.addEventListener('click', e => { const a = e.target.closest('a[href="#home"]'); if (a && now === 'home') { e.preventDefault(); homeShow(true, true); } }); const first = page.dataset.go; delete page.dataset.go; first ? openCase(first) : show(location.hash.slice(1)); if (now === 'home') Promise.race([settled, new Promise(r => setTimeout(r, 6000))]).then(() => setTimeout(data, 600));
  for (const t of ['pointerover', 'focusin']) document.addEventListener(t, e => { if (e.target.closest?.('a[href="#sand"],[data-go]')) data(); }, { passive: true });
}
/** 页面更新时交接本页所存（布局、进度、自创人物） */
const hot = window.claude?.hot; hot?.snapshot?.(() => store.all()); let up = 0; const start = d => { if (up++) return; for (const [k, v] of Object.entries(d || {})) if (store.get(k) == null) store.set(k, v); boot(); }; if (hot?.ready) { hot.ready(start); setTimeout(start, 1200); } else start(hot?.data);
