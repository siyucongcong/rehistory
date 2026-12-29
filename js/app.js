// 总装：载入数据、目录切换、各页联动。主页不等数据，先看得见；人物和地图随后在后台取
import { db, load, later, add, edit } from './data.js'; import { net, kick, settle } from './net.js';
import { homeShow, settled, hold } from './home.js';
import { mountSand, addToSand, openWar, openPre, midway, inWar, freeMode, openSync, pause, redraw, resize } from './sandbox.js';
import { mountPast, openPast, pausePast, resizePast, refreshPast } from './past.js';
import { mountPeople, mountCode, mountPoly, mountNotes, people } from './library.js';
import { setHooks } from './dossier.js';
import { tourSetup, tourIn, tourCase } from './tour.js';
import { ready, essay, summon } from './summon.js';
import { $, $$, esc, toast, store, sheet, closeSheets, presize } from './ui.js';
import { BYTES, LATE } from './meta.js';

const VIEWS = { home: 1, sand: 0, people: 0, code: 0, poly: 0, notes: 0 }, sandHooks = { people: take, past: (y, at) => past(y ? { ...at, y } : null) };
/** 存档码中附带的自创人物与改过的能力值 */
function take(list) { let k = 0; const num = (a, n) => Array.isArray(a) && a.length === n && a.every(v => Number.isFinite(v) && v >= 0 && v <= 100); for (const p of (Array.isArray(list) ? list : []).slice(0, 24)) { if (!num(p?.abi, 8) || !num(p?.per, 4) || typeof p.id !== 'string') continue; if (p.n) { if (db.map.get(p.id) && !db.map.get(p.id).own) continue; if (!Array.isArray(p.y) || !Array.isArray(p.r) || !['君', '将', '谋', '臣'].includes(p.role)) continue; add({ ...p, n: String(p.n).slice(0, 12), st: String(p.st || '自创').slice(0, 10), tr: (p.tr || []).filter(t => typeof t === 'string').slice(0, 5), ref: Array.isArray(p.ref) ? p.ref : [] }); k++; } else if (db.map.has(p.id)) { edit(p.id, { abi: p.abi, per: p.per }); k++; } } if (k) toast(`存档码里带有 ${k} 位自己创建或修改过的人物，已经一起导入`); }

/** 沙盘页的两种模式各占一块：自由编排（连同战局推演）与回顾历史，用到才建 */
const made = {}; let mode = store.get('sandtab', 'free');
async function swap(k) { mode = k; store.set('sandtab', k); const [a, b] = $('#v-sand').children; a.hidden = k !== 'free'; b.hidden = k !== 'past'; if (k === 'past' && !db.full) { if (made.free) pause(); if (!await chron(b) || mode !== 'past' || made.past) return; if (now !== 'sand') { VIEWS.sand = 0; return; } } if (k === 'past') { if (made.free) pause(); if (!made.past) { made.past = 1; mountPast(b, { free: () => { swap('free'); if (inWar()) freeMode(); }, war: id => war(id), sync: bring }); } else resizePast(); } else { if (made.past) pausePast(); if (!made.free) { made.free = 1; mountSand(a, sandHooks); } else resize(); } tourIn(k); }
/** 打开回顾历史，o 停在哪里 */
async function past(o) { const t = ++goes; await swap('past'); if (o && made.past && t === goes) openPast(o); } let goes = 0;
/** 历代大事年表没到齐，就在这一块显示进度；取不到时给出按钮。返回到齐与否 */
let wait = null; const chron = el => wait ??= (async () => { el.innerHTML = '<div class="late"><div class="boot" role="status"><p></p><div class="pg"><i></i></div></div></div>'; const box = el.firstElementChild; await bring1(box.firstElementChild, t => later(t), LATE, '正在载入历代大事'); wait = null; if (box.isConnected) box.remove(); return true; })();
/** 把回顾历史里那一刻的世界搬进自由编排 */
const bring = async (h, o) => { const t = made.free && midway(); if (t && !await ask(t)) return; swap('free'); openSync(h, o); };
const war = async (id, sw) => { const t = made.free && midway(); if (t && !await ask(t)) return; swap('free'); openWar(id, sw); };
const M = { sand: () => swap(mode === 'past' ? 'past' : 'free'), people: mountPeople, code: mountCode, poly: el => mountPoly(el, { war: id => { go('sand'); war(id); }, reignOf: id => { go('sand'); past({ reign: id }); } }), notes: mountNotes };
const page = document.documentElement; let now = '', loaded = false;
/** 档案馆：历史人物、变法改革、王朝兴衰共用顶部一项，左侧竖排标签切换；从顶部进来回到上次看的那一页 */
const ARC = ['people', 'code', 'poly'];
/** 切到某一页；数据还没到就先显示进度，到了再打开。返回这一页有没有打开（中途去了别处则没有） */
async function show(k) {
  if (k === 'fate') { mode = 'past'; if (VIEWS.sand) swap('past'); history.replaceState(null, '', '#sand'); k = 'sand'; } if (k === 'arc') { k = ARC.includes(now) ? now : store.get('arc', 'people'); if (!ARC.includes(k)) k = 'people'; history.replaceState(null, '', '#' + k); } if (ARC.includes(k)) store.set('arc', k); if (!(k in VIEWS)) k = 'home'; now = page.dataset.v = k; closeSheets(); $$('#nav a, #arc a').forEach(a => a.getAttribute('href') === '#' + k || a.hash === '#arc' && ARC.includes(k) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); $('#nav [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  homeShow(k === 'home'); if (k === 'notes') setTimeout(() => { if (now === k) presize($$('.gtx > section')); }, 900); if (k !== 'sand') { goes++; if (made.free) pause(); pausePast(); } if (k !== 'home' && !loaded) { await data(); if (now !== k) return false; }
  for (const s of $$('.view')) s.hidden = s.id !== 'v-' + k; if (!VIEWS[k]) { VIEWS[k] = 1; try { M[k]($(`#v-${k}`).firstElementChild); } catch (e) { console.error(e); VIEWS[k] = 0; $(`#v-${k}`).firstElementChild.innerHTML = '<p class="warn pad">这一页没能打开，请刷新页面再试。</p>'; } } else if (k === 'sand') mode === 'past' ? resizePast() : resize(); return !!VIEWS[k];
}
const go = k => { if (location.hash !== '#' + k) history.replaceState(null, '', '#' + k); return show(k); };
/** 手上还有推演到一半的一局时，先问一声再换掉 */
const ask = t => new Promise(r => { let yes = false; const d = sheet(`<h2>要换成新的一局吗？</h2><p>“${esc(t)}”这一局还没有推演完。打开新的一局以后，这次推演的进度会被清掉。</p><div class="acts"><button class="pri" data-y>打开新的一局</button><button data-n autofocus>留在这一局</button></div>`, { cls: 'ask', label: '要换成新的一局吗？', modal: true }); d.addEventListener('click', e => { if (e.target.closest('[data-y]')) yes = true; if (e.target.closest('[data-y],[data-n]')) d.close(); }); d.addEventListener('close', () => r(yes)); });
/** 从主页直接打开一局：p 现成布局、w 战局（可带要对调的两位）、g 世界大战、r 历史节点（可带接手的人）、y 某一年 */
async function openCase(code) { const [k, id, x] = code.split(':'); if (k === 'f') { mode = 'free'; if (location.hash !== '#sand') history.pushState(null, '', '#sand'); if (await show('sand')) swap('free'); return; } if (location.hash !== '#sand') history.pushState(null, '', '#sand'); mode = k === 'r' || k === 'y' ? 'past' : 'free'; if (!await show('sand')) return; const t = mode === 'free' && made.free ? midway() : ''; if (t && !await ask(t)) return; tourCase(); if (mode === 'past') { await past(k === 'r' ? { reign: id, lord: x } : { y: +id, area: x }); return; } swap(mode); if (k === 'p') openPre(+id); else openWar(id, x?.split(',')); }

/** 存着的布局是不是从史实开局的：是的话一开始就要用到大事年表 */
const fromFact = c => { try { return !!c && 'h' in JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(c.replace(/^QSSP/, '').replace(/-/g, '+').replace(/_/g, '/')), x => x.charCodeAt(0)))); } catch { return false; } };
/** 边取边报进度：run(报数) 取数据，all 总字节，from 进度条从百分之几起。久没动静时说明正在重连，并给出按钮；取不到就停下来等人点，已经取到的不重来 */
async function bring1(box, run, all, say, from = 0) {
  const bar = $('i', box), msg = $('p', box), btn = document.createElement('button'); let v = 0, on = null, dead = false; btn.className = 'pri'; btn.hidden = true; btn.addEventListener('click', () => on?.()); box.append(btn); const put = s => { if (msg.dataset.s !== s) { msg.dataset.s = s; msg.textContent = s; } }, key = (t, f) => { on = f; if (btn.dataset.s !== t) { btn.dataset.s = t; btn.textContent = t; } btn.hidden = !t; };
  const draw = () => { if (dead) return; const p = Math.round(from + v * (100 - from)); bar.style.width = p + '%'; const quiet = performance.now() - net.at; put(v >= .995 ? `${say}，马上就好` : quiet > 6e3 ? `网络没有回应，正在重新连接，已完成${p}%` : `${say}，已完成${p}%`); if (quiet > 9e3 && v < .995) key('马上重试', () => { net.at = performance.now(); kick(); draw(); }); else key('', null); }; net.at = performance.now(); const T = setInterval(draw, 1000);
  for (;;) { dead = false; draw(); try { await run(n => { v = Math.max(v, Math.min(1, n / all)); draw(); }); break; } catch (e) { console.error(e); dead = true; put('没能载入，可能是网络断了。已经下载的部分会留着。'); await new Promise(r => key('再试一次', r)); net.at = performance.now(); } } clearInterval(T); btn.remove();
}

/** 人物、地图等只取一次；没取到就给出“再试一次”，点了接着取 */
let need = null; const data = () => need ??= (async () => {
  const kept = [store.get('sand'), ...(store.get('sandbs') || []).map(b => b.c)].some(fromFact), full = mode === 'past' || kept; if (now === 'home') hold(true); await bring1($('#boot'), t => load(t, full), full ? BYTES : BYTES - LATE, '正在载入人物和地图', 10); const rest = () => { hold(false); settle(); }; /* 先补历代大事，再轮到画稿、字体和录像，免得挤在一起 */ if (full) rest(); else { const T = setTimeout(rest, 6e4); later().catch(e => console.warn('历代大事没取到，用到时再取', e)).then(() => { clearTimeout(T); rest(); }); } $('#boot p').textContent = '正在布置沙盘…';
  await new Promise(r => setTimeout(r, 20)); loaded = true; page.dataset.ok = 1; tourSetup({ open: k => { go('sand'); swap(k); }, ask: async () => { const t = made.free && midway(); return !t || ask(t); } }); $('#boot').remove(); setHooks({ sand: id => { go('sand'); swap('free'); addToSand(id); }, past: id => { go('sand'); past({ lord: id }); }, changed: () => { if (made.free) redraw(); people(); refreshPast(); } });
  ready().then(ok => { if (!ok) return; sandHooks.essay = essay; setHooks({ summon }); });
})();

function boot() {
  page.dataset.app = 1; addEventListener('hashchange', () => show(location.hash.slice(1))); $('#v-home').addEventListener('click', e => { const a = e.target.closest('[data-go]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); openCase(a.dataset.go); });
  document.addEventListener('click', e => { const a = e.target.closest('a[href="#home"]'); if (a && now === 'home') { e.preventDefault(); homeShow(true, true); } }); const first = page.dataset.go; delete page.dataset.go; first ? openCase(first) : show(location.hash.slice(1)); if (now === 'home') Promise.race([settled, new Promise(r => setTimeout(r, 6000))]).then(() => setTimeout(data, 600));
  for (const t of ['pointerover', 'focusin']) document.addEventListener(t, e => { if (e.target.closest?.('a[href="#sand"],[data-go]')) data(); }, { passive: true });
}
/** 页面更新时交接本页所存（布局、进度、自创人物） */
const hot = window.claude?.hot; hot?.snapshot?.(() => store.all()); let up = 0; const start = d => { if (up++) return; for (const [k, v] of Object.entries(d || {})) if (store.get(k) == null) store.set(k, v); boot(); }; if (hot?.ready) { hot.ready(start); setTimeout(start, 1200); } else start(hot?.data);
