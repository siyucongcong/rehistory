// 数据：人物库、剧本、总谱；史评分包按需载入；玩家改过的能力值与自创人物
import { loadAva } from './ava.js';
import { setYears, setAnnal } from './years.js';
import { ys } from './text.js';
import { store } from './ui.js';
import { setPeople, patchPeople, setMaps } from './pool.js';
import { setWorld, setEras } from './world.js'; import { setGraphs } from './graph.js'; import { setLand } from './land.js'; import { setDeeds } from './deeds.js'; import { setBonds, setBondPeople, resetTies } from './bonds.js';
import { setHeirs } from './heirs.js'; import { altOf } from './alias.js'; import { get } from './net.js';

export const db = { list: [], map: new Map(), wars: [], reigns: [], poly: [], orig: new Map(), team: new Map(), full: false };
/** 各份数据只取一次；没取到的，下回再叫时接着取，取到的不重来 */
const jobs = new Map(), seen = {}; let hear = null;
const file = (k, low) => { let j = jobs.get(k); if (!j) { j = get(`data/${k}.json`, n => { seen[k] = n; hear?.(); }, low); jobs.set(k, j); j.catch(() => jobs.delete(k)); } return j; };
/** 只有回顾历史和从史实开局才用得到的，进了沙盘再补 */
const LATER = ['reigns', 'annal']; let more = null;
export const later = tick => { if (tick) hear = () => tick(LATER.reduce((s, k) => s + (seen[k] || 0), 0)); return more ??= Promise.all(LATER.map(k => file(k, !tick))).then(([r, an]) => { db.reigns = r; setAnnal(an); db.full = true; }, e => { more = null; throw e; }); };
/** full：一开始就要用到史实年表 */
export async function load(tick, full) {
  const first = ['people', 'wars', 'polities', 'world', 'graphs', 'eras', 'land', 'events', 'worldwars', 'fic', 'bonds', 'years', 'heirs'], all = full ? [...first, ...LATER] : first; hear = () => tick?.(all.reduce((s, k) => s + (seen[k] || 0), 0)); hear();
  const pics = loadAva(), [L] = await Promise.all([Promise.all(first.map(k => file(k))), full && later()]), [p, w, o, m, g, e, l, d, ww, fic, b, yy, he] = L; await pics; hear = null; setWorld(m); setLand(l); setGraphs(g); setEras(e); setYears(yy); setDeeds(d); setBonds(b); setHeirs(he); setMaps({ m, g, l, d, e, b, h: he }); // 各年列国疆界也要给后台线程：部族动员要查当年是谁的故土
  db.wars = [...ww.map(x => ({ ...x, map: 'world', world: 1 })), ...w]; db.poly = o; db.list = [...p, ...fic]; for (const q of db.list) { db.map.set(q.id, q); q.fame = fame(q); q.k = keys(q); } for (const q of store.get('own', [])) add(q, true); for (const [id, e] of Object.entries(store.get('edits', {}))) edit(id, e, true); for (const q of db.list) for (const l of q.lord || []) { let t = db.team.get(l); if (!t) db.team.set(l, t = []); t.push(q.id); } enKeys(); setBondPeople(db.map); setPeople(db.map);
}
export const gen = p => .6 * p.abi[1] + .25 * p.abi[2] + .15 * p.abi[0];
const fame = p => { const s = p.abi.slice().sort((a, b) => b - a); return (s[0] + s[1] + s[2]) / 3 + (p.ref?.length || 0) * 1.6 + (p.role === '君' ? 5 : 0) + (p.r[1] - p.r[0]) * .06; };
export const life = p => `${p.yc ? '约' : ''}${ys(p.y[0])}–${ys(p.y[1])}`;
export const whenR = p => p.role === '君' ? `${ys(p.r[0])}–${ys(p.r[1])}在位或掌权` : `${ys(p.r[0])}–${ys(p.r[1])}`;
const packs = new Map(), lores = new Map();
/** 小传两包并成一个文件 */
const pk = n => typeof n === 'number' ? 'm' + (n >> 1) : n;
/** 某人的小传、史评与改革细目 */
export async function lore(id) { if (lores.has(id)) return lores.get(id); const p = db.map.get(id); if (p?.lore) return p.lore; if (p?.lo == null) return null; const f = pk(p.lo); if (!packs.has(f)) packs.set(f, Promise.all([get(`data/lore/${f}.json`), window.I18N?.pack(f)]).then(([l]) => { for (const x of l) lores.set(x.id, x); }, e => { packs.delete(f); throw e; })); await packs.get(f); return lores.get(id); }
export async function allLore(tick) { const one = new Map(); for (const p of db.list) if (p.lo != null && !p.fic && !one.has(pk(p.lo))) one.set(pk(p.lo), p.id); let k = 0; await Promise.all([...one.values()].map(async id => { await lore(id); tick?.(++k / one.size); })); return lores; }
/** 修改能力值；传 null 则恢复 */
export function edit(id, e, quiet) { const p = db.map.get(id); if (!p) return; if (!db.orig.has(id)) db.orig.set(id, { abi: p.abi, per: p.per }); const o = db.orig.get(id); p.abi = e?.abi?.slice() || o.abi; p.per = e?.per?.slice() || o.per; p.ed = e ? 1 : 0; if (quiet) return; const all = store.get('edits', {}); if (e) all[id] = { abi: p.abi, per: p.per }; else delete all[id]; store.set('edits', all); patchPeople([p]); }
export function add(p, quiet) { p.fame = 200; p.own = 1; p.k = keys(p); const k = db.list.findIndex(q => q.id === p.id); if (k >= 0) db.list[k] = p; else db.list.push(p); db.map.set(p.id, p); if (quiet) return p; resetTies(); store.set('own', db.list.filter(q => q.own)); patchPeople([p]); return p; }
export function drop(id) { db.list = db.list.filter(p => p.id !== id); db.map.delete(id); resetTies(); store.set('own', db.list.filter(q => q.own)); }
const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ'’]/g, '').replace(/đ/g, 'd').replace(/[\s·_\-—、，,.（）()]/g, '');
const keys = p => [...(p.a || '').split(/[，,、（）]/), ...altOf(p), p.au || ''].map(norm).filter(Boolean);
const enKeys = () => { if (!window.I18N?.on) return; for (const p of db.list) if (!p.ek) { const e = I18N.en(p.n); if (e) { p.k.push(e); p.ek = 1; } } }; window.I18N?.change(enKeys);
const rank = (p, k) => { const n = norm(p.n); return n === k ? 4 : p.k.includes(k) ? 3 : n.startsWith(k) ? 2 : n.includes(k) ? 1 : 0; };
const lev = (a, b) => { let r = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const t = [i]; for (let j = 1; j <= b.length; j++) t[j] = Math.min(r[j] + 1, t[j - 1] + 1, r[j - 1] + (a[i - 1] !== b[j - 1])); r = t; } return r[b.length]; };
/** 一二字之差的人名，供查无此人时提示 */
export function near(q) { const k = norm(q || ''); if (k.length < 3) return []; const m = k.length > 4 ? 2 : 1, L = []; for (const p of db.list) { let b = 9; for (const x of [norm(p.n), ...p.k]) if (Math.abs(x.length - k.length) <= m && x.length > 2) b = Math.min(b, lev(x, k)); if (b <= m) L.push([b, p]); } return L.sort((a, b) => a[0] - b[0] || b[1].fame - a[1].fame).slice(0, 4).map(x => x[1]); }
/** 某人是否合于所搜之字（人名、别号、国号） */
export const hit = (p, q) => { const k = norm(q || ''); return !k || norm(p.n).includes(k) || p.k.some(x => x.includes(k)) || `${norm(p.st)}|${window.I18N?.en(p.st) || ''}`.includes(k); };
/** src：真 只看史实人物，虚 只看小说人物；book 为作品（《…》）或作者名 */
export function search(q, { role, reg, sort = 'fame', tr, src, book } = {}) { const k = norm(q || ''); let L = db.list.filter(p => (!src || (src === '虚') === !!p.fic) && (!book || p.st === book || p.au === book) && (!role || p.role === role) && (!reg || p.reg === reg) && (!tr || (p.tr || []).includes(tr)) && (!k || norm(p.n).includes(k) || p.k.some(x => x.includes(k)) || `${norm(p.st)}|${window.I18N?.en(p.st) || ''}`.includes(k) || (/^[a-z]+$/.test(k) && norm(p.id).includes(k)))); const key = { fame: p => -p.fame, era: p => p.r[0], gen: p => -gen(p) }[sort] || (p => -p.abi[+sort]); L.sort((a, b) => k ? rank(b, k) - rank(a, k) || key(a) - key(b) : key(a) - key(b)); return L; }
