// 可复现随机数：同一局码必得同一结局
export function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
export function rng(seed) {
  let a = seed >>> 0;
  const f = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  let spare = null;
  return {
    f, get state() { return [a, spare]; }, set state([x, y]) { a = x; spare = y; },
    range: (lo, hi) => lo + (hi - lo) * f(), int: (lo, hi) => Math.floor(lo + (hi - lo + 1) * f()), chance: p => f() < p, pick: arr => arr[Math.floor(f() * arr.length)],
    gauss: (m = 0, s = 1) => { if (spare !== null) { const v = spare; spare = null; return m + s * v; } let u, v, r; do { u = 2 * f() - 1; v = 2 * f() - 1; r = u * u + v * v; } while (r >= 1 || r === 0); const k = Math.sqrt(-2 * Math.log(r) / r); spare = v * k; return m + s * u * k; }
  };
}
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
