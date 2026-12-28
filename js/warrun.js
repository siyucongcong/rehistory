// 一局军事推演：在引擎之外裹一层底稿——逐月快照、裁断与号令、歧路。故可回看任一年月，可刷新后接回，可从某月另开一支。
import { createWar, months, fate, command, parley, edict, allied, team } from './war.js';
import { annals, verdict } from './text.js';
import { reader, yearend } from './wartale.js';

/** 引擎改动、旧底稿不能照样重推时，此数加一 */
export const VER = 11;
const same = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
export class WarRun {
  /** o: {cfg, g, people, y0, color(W,f) 新起势力之色, first(i) 起首之色, tape, player, ask:{plan}} */
  constructor(o) {
    this.o = o; this.tape = {}; for (const n in o.tape || {}) this.tape[n] = { ...o.tape[n], ...(o.tape[n].c ? { c: o.tape[n].c.slice() } : {}) }; this.n = 0; this.ap = 0; this.snaps = []; this.lines = []; this.q = null; this.done = false; this.memo = {}; this.seen = 0; this.after = null;
    const W = this.W = createWar({ ...o.cfg, ...(o.player >= 0 ? { player: o.player } : {}) }, o.g, o.people); W.ask = o.player >= 0 && o.ask ? { ...o.ask } : null; W.fac.forEach((f, i) => { f.color = o.first ? o.first(i) : i; }); this.say = annals(W, o.people); this.why = reader(W, o.people, o.y0); this.snap();
  }
  get at() { return this.snaps.at(-1); }
  get player() { return this.W.cfg.player ?? -1; }
  /** 走一步：至月末、或遇抉择、或终局。v 为对抉择之答 */
  step(v) {
    if (this.done) return { type: 'end' }; const T = this.tape[this.n], W = this.W; this.heed(); if (T && 'v' in T) v = T.v; else if (this.q && v !== undefined) (this.tape[this.n] ||= {}).v = v; this.n++; this.ap = 0;
    this.it ||= months(W); const r = this.it.next(v); this.q = null; this.write(this.snaps.length); if (!r.done && r.value.type === 'ask') return this.q = { ...r.value, y: W.t, m: W.m };
    if (r.done) { this.it = null; if (this.after != null && !W.over) this.still(); const x = yearend(W, this.memo); if (x && !W.over) this.lines.push({ e: { k: '岁', y: W.t, m: 12 }, x, at: this.snaps.length }); } this.snap(); if (W.over) { this.done = true; return { type: 'end' }; } return { type: 'month' };
  }
  /** 一统之后续推：天下之半已失，即为复分 */
  still() { const W = this.W, T = W.fac.filter(f => f.alive).sort((a, b) => b.core - a.core)[0]; if (!T || T.core / this.total() < .5) W.over = { how: '割据', win: -1, top: T ? T.i : -1, t: W.t, split: true }; }
  /** 底稿上此步之前的号令，依次施行 */
  heed() { const c = this.tape[this.n]?.c; if (!c) return; let k = 0; for (; this.ap < c.length; this.ap++, k++) this.apply(c[this.ap]); if (k) { const q = !!this.q, s = this.snaps.pop(); this.write(this.snaps.length + (q ? 1 : 0)); this.snap(); if (q) Object.assign(this.at, { n: s.n, t: s.t, m: s.m }); } }
  /** 当下所发之号令：即刻施行，并记入底稿 */
  act(c) { const T = this.tape[this.n] ||= {}, l0 = this.lines.length; (T.c ||= []).push(c); this.heed(); return this.lines.slice(l0); }
  apply(c) {
    const W = this.W; switch (c.k) {
      case '令': command(W, c.v); break; case '掌': W.orders = {}; W.cfg.player = c.f; W.ask = c.f >= 0 ? { plan: !!c.plan } : null; break; case '问': W.ask = c.on ? { plan: !!c.plan } : null; break;
      case '使': parley(W, c.v, c.f); break; case '政': edict(W, c.v, c.at); break; case '天': fate(W, c.v, { ...c.o }); break; case '天数': W.R.state = [c.seed, null]; break;
      case '续': if (!W.over) break; this.v1 = verdict(W, this.o.people, this.o.y0); this.after = W.over.t; this.unif = W.over.win; W.over = null; W.cfg.goal = 9; W.cfg.span = W.t + 300; this.done = false; break;
    }
  }
  write(at) { const L = this.W.log; for (; this.seen < L.length; this.seen++) { const e = L[this.seen], x = this.say(e), me = this.player >= 0 && [e.f, e.d, e.to, e.by].includes(this.player); if (x.w > 0) this.lines.push({ e, at, x: { ...x, w: Math.max(me ? 2 : 1, Math.min(4, x.w)), x: this.why(e), me } }); } }
  total() { let s = 0; const W = this.W; W.prov.forEach((p, i) => { if (W.core[i]) s += p.pop; }); return s; }
  snap() {
    const W = this.W, N = W.prov.length, own = new Int16Array(N), siege = []; for (let i = 0; i < N; i++) { const p = W.prov[i]; own[i] = p.own; if (p.siege && p.own >= 0 && p.sy === W.t) siege.push(i); } for (const f of W.fac) if (f.color == null) f.color = this.o.color ? this.o.color(W) : f.i;
    const last = this.at, yr = !last || last.t !== W.t, ord = yr ? Uint8Array.from(W.prov, p => Math.max(0, Math.min(100, p.ord))) : last.ord, pr = yr ? Uint16Array.from(W.prov, p => Math.min(65000, Math.round(p.pop / Math.max(1e-6, p.p0 ?? p.base) * 1000))) : last.pr, F = W.fac.map(f => { const a = f.a, L = f.lords.at(-1), tm = f.alive ? team(W, f) : [], ids = tm.map(q => q.id).join(), loy = W.bond ? tm.map(q => Math.round(q.loyal)).join() : '', k = `${f.alive}|${a.n}|${f.cap}|${f.army.toFixed(2)}|${Math.round(f.core)}|${f.land.size}|${Math.round(f.gold)}|${f.grain.toFixed(1)}|${Math.round(f.pre)}|${Math.round(f.weary)}|${f.done.length}|${ids}|${loy}|${W.t}|${W.alli.size}|${f.gen}|${f.out || ''}|${f.wait > W.t ? 1 : 0}|${Math.round(f.will ?? 100)}|${f.fled || ''}`, old = last?.F[f.i]; if (old && old.key === k) return old;
      let o = 0, core = 0, pop = 0; for (const i of f.land) { const p = W.prov[i]; o += p.ord * p.pop; pop += p.pop; if (W.core[i]) core += p.pop; }
      return { key: k, i: f.i, n: f.nation || a.n, ld: a.n, camp: W.camps ? f.camp ?? null : null, will: W.total ? Math.round(f.will ?? 100) : null, out: f.out || 0, wait: f.wait > W.t ? 1 : 0, fled: f.fled || 0, id: a.fake ? null : a.id, alive: f.alive, cap: f.cap, army: f.army, core, sz: f.land.size, gold: f.gold, grain: f.grain, gr: f.gr, pre: f.pre, weary: f.weary, A: f.A, best: f.best, ord: o / Math.max(1, pop), al: f.alive ? W.fac.filter(g => g !== f && g.alive && allied(W, f.i, g.i)).map(g => g.i) : [], age: Math.max(1, Math.round(f.clock + Math.max(0, W.t - 1) - a.born)), rule: Math.max(1, W.t - L.from + (W.m ? 0 : 1)), gen: f.lords.length, kid: f.child > W.t, team: ids, loy, done: f.done.length, usurp: !!f.usurp, from: f.from ?? null, end: f.end, color: f.color }; });
    let wild = ''; if (W.bond) { wild = [...W.free].filter(([, z]) => z.a.from <= W.t && z.a.to > W.t).map(([id]) => id).join(); if (last && last.wild === wild) wild = last.wild; }
    this.snaps.push({ wild, n: this.n, t: W.t, m: W.m || 0, own: last && same(last.own, own) ? last.own : own, siege, ord, pr, F, men: W.men, tot: this.total(), hege: W.hege ?? -1, over: !!W.over });
  }
  /** 照底稿重走至第 k 个快照（或至终局）；遇底稿未答之问即止 */
  seek(k) { while (this.snaps.length <= k) { if (this.done) { const c = this.tape[this.n]?.c; if (c && this.ap < c.length) { this.heed(); if (!this.done) continue; } return null; } const r = this.step(); if (r.type === 'ask' && !(this.tape[this.n] && 'v' in this.tape[this.n])) return r; } this.heed(); return null; }
  /** 自第 k 个快照处另开一支：re 则换天时 */
  branch(k, re) { const s = this.snaps[k], tape = {}; for (const n in this.tape) { if (+n < s.n) tape[n] = this.tape[n]; else if (+n === s.n && this.tape[n].c) tape[n] = { c: this.tape[n].c.slice() }; } if (re) (tape[s.n] ||= {}).c = [...(tape[s.n].c || []), { k: '天数', seed: (Math.random() * 1e9) | 0 }]; const r = new WarRun({ ...this.o, tape }); r.seek(k); r.cut = { t: s.t, m: s.m }; return r; }
  save() { return { ver: VER, tape: this.tape, at: this.snaps.length - 1, player: this.o.player ?? -1, ask: this.o.ask || null, cut: this.cut || null, done: this.done ? 1 : 0, q: this.q ? 1 : 0 }; }
}
/** 某年某月之快照序；无则取其前最近者 */
export const seekAt = (S, t, m = 12) => { let a = 0, b = S.length - 1; while (a < b) { const c = (a + b + 1) >> 1; if (S[c].t < t || (S[c].t === t && S[c].m <= m)) a = c; else b = c - 1; } return a; };
