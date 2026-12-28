// 后台线程池：建不起线程时改在主线程分片推演
import { breath } from './ui.js'; import { graphAt } from './graph.js'; import { worldOf } from './theatre.js'; import { runWar } from './war.js'; 
let W = null, dead = false, seq = 0, people = new Map(), maps = null; const jobs = new Map(), size = Math.max(2, Math.min(8, (navigator.hardwareConcurrency || 4) - 1));
export const setPeople = m => { people = m; W?.forEach(w => w.postMessage({ k: 'people', all: [...m.values()] })); };
/** 世界图与分图之原始数据，供各线程自建 */
export const setMaps = o => { maps = o; W?.forEach(w => w.postMessage({ k: 'maps', ...o })); };
export const patchPeople = list => W?.forEach(w => w.postMessage({ k: 'people', set: list }));
/** 逐个建起线程：每建一个就让页面先出一帧，免得一次把几份地图资料都复制过去时卡住 */
let up = null; const pool = () => up ||= (async () => {
  if (dead) return null; W = []; try { while (W.length < size) { W.push((() => { const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); w.load = 0; w.onmessage = ({ data }) => { const j = jobs.get(data.id); if (!j) return; if (data.err) { jobs.delete(data.id); w.load--; j.no(new Error(data.err)); return; } if (data.part) j.part?.(data.part); if (data.done) { jobs.delete(data.id); w.load--; j.ok(data); } }; w.onerror = e => { e.preventDefault?.(); dead = true; for (const [, j] of jobs) j.no(new Error('线程不可用')); jobs.clear(); W?.forEach(x => x.terminate()); W = null; }; if (maps) w.postMessage({ k: 'maps', ...maps }); w.postMessage({ k: 'people', all: [...people.values()] }); return w; })()); await breath(); if (dead) return null; } } catch { dead = true; W = null; } return W;
})();
async function send(msg, part, w) { const p = await pool(); if (!p || dead) throw new Error('线程不可用'); w ||= p.reduce((a, b) => b.load < a.load ? b : a); w.load++; const id = ++seq; return new Promise((ok, no) => { jobs.set(id, { ok, no, part }); w.postMessage({ id, ...msg }); }); }
/** 某局所用之图 */
export const graph = (k, c) => k === 'world' ? worldOf(c.node, c.zone ? new Set(c.zone) : null) : graphAt(k, c?.y);
/** 同一局面推 n 局；seed0 相同则各局天时相同，便于对照 */
export async function batch(cfg, n, seed0, tick) {
  const seeds = Array.from({ length: n }, (_, i) => (seed0 + i * 7919) >>> 0), out = [], got = r => { for (const x of r) out.push(x); tick?.(out.length / n); };
  const p = await pool(); if (p) try { const c = Math.ceil(n / p.length / 2), parts = []; for (let i = 0; i < n; i += c) parts.push(seeds.slice(i, i + c)); await Promise.all(parts.map((s, i) => send({ k: 'war', cfg, seeds: s }, got, p[i % p.length]))); return out.sort((a, b) => seeds.indexOf(a.seed) - seeds.indexOf(b.seed)); } catch (e) { if (!dead) throw e; out.length = 0; }
  let t = performance.now(); for (const seed of seeds) { const r = runWar({ ...cfg, seed }, graph(cfg.map, cfg), people); got([{ seed, win: r.root, how: r.how, t: r.t, lord: r.lord, usurp: r.usurp, own: r.win, camp: r.camp ?? null }]); if (performance.now() - t > 24) { await new Promise(r => setTimeout(r)); t = performance.now(); } } return out;
}
/** 统计：每方胜率、割据率、归一之年 */
export function tally(res, n) { const c = new Array(n).fill(0), ys = []; let none = 0; for (const r of res) if (r.win >= 0 && r.win < n) { c[r.win]++; ys.push(r.t); } else none++; ys.sort((a, b) => a - b); return { n: res.length, p: c.map(x => x / res.length), none: none / res.length, med: ys.length ? ys[ys.length >> 1] : null, lo: ys[ys.length * .1 | 0], hi: ys[ys.length * .9 | 0] }; }
