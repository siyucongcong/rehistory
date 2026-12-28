// 后台推演：批量开局
import { setWorld, setEras } from './world.js'; import { setLand } from './land.js'; import { setDeeds } from './deeds.js'; import { setBonds, setBondPeople } from './bonds.js'; import { setHeirs } from './heirs.js'; import { graphAt, setGraphs } from './graph.js'; import { worldOf } from './theatre.js'; import { runWar } from './war.js';
let P = new Map(); const graph = (k, c) => k === 'world' ? worldOf(c.node, c.zone ? new Set(c.zone) : null) : graphAt(k, c?.y);
addEventListener('message', ({ data: { id, k, ...a } }) => { try {
  if (k === 'people') { if (a.all) P = new Map(a.all.map(p => [p.id, p])); for (const p of a.set || []) P.set(p.id, p); setBondPeople(P); }
  else if (k === 'maps') { setWorld(a.m); setLand(a.l); setGraphs(a.g); setEras(a.e); setDeeds(a.d); setBonds(a.b); setHeirs(a.h); }
  else if (k === 'war') { const g = graph(a.cfg.map, a.cfg), out = []; let t = performance.now(); for (let i = 0; i < a.seeds.length; i++) { const r = runWar({ ...a.cfg, seed: a.seeds[i] }, g, P); out.push({ seed: a.seeds[i], win: r.root, how: r.how, t: r.t, lord: r.lord, usurp: r.usurp, own: r.win, camp: r.camp ?? null }); if (performance.now() - t > 160) { postMessage({ id, part: out.splice(0) }); t = performance.now(); } } postMessage({ id, part: out, done: true }); }
} catch (e) { postMessage({ id, err: String(e?.stack || e) }); } });
