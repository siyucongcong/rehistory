// 继任次序：史上接在某位君主后面的是谁（data/heirs.json），以及史书没有下文时由哪位亲属接位
import { clamp } from './rng.js';

let N = [], R = {}, at = new Map();
/** N：[姓名（库中人物为 0）, 人物号, 在位年数, 下一位, 才干, 生年]；R：{'前任>继任': [关系, 方式]}，方式 1 夺位、2 取代旧朝 */
export const setHeirs = d => { N = d?.N || []; R = d?.R || {}; at = new Map(); N.forEach((e, i) => { if (e[1]) at.set(e[1], i); }); };
export const spotOf = id => at.get(id) ?? -1;
/** 某一位之后依次是谁：[{at, n, id, len, q, b, rel, by}…]，至多看八位 */
export function lineOf(i) { const L = []; for (let j = N[i]?.[3] ?? -1, k = 0; j >= 0 && k < 8; j = N[j][3], k++) { const e = N[j], r = R[i + '>' + j]; L.push({ at: j, n: e[0], id: e[1] || null, len: e[2], q: e[4], b: e[5], rel: r?.[0] || '', by: r?.[1] || 0 }); } return L; }

const CN = '一二三四五六七八九', num = n => (n > 19 ? CN[(n / 10 | 0) - 1] : '') + (n > 9 ? '十' : '') + (n % 10 ? CN[n % 10 - 1] : '');
/** 辈分（以最后一位留下姓名的君主为 0）对应的叫法：先直系，后旁支 */
const NAME = { [-1]: ['之叔', '堂叔'], 0: ['之弟', '堂弟', '族弟'], 1: ['之子', '次子', '幼子', '之侄', '堂侄', '养子'], 2: ['之孙', '次孙', '侄孙', '堂侄孙', '族孙'], 3: ['曾孙', '曾侄孙', '族曾孙'] };
const KIND = { 之叔: '叔父', 堂叔: '堂叔', 之弟: '弟弟', 之子: '儿子', 之侄: '侄子', 之孙: '孙子' };
/** 各地常见的传位办法：[关系, 份量]。长子 之外，也有次子、幼子、兄弟、叔侄、养子接位 */
const WAY = { 草原: [['长', 30], ['次', 14], ['幼', 10], ['弟', 26], ['侄', 14], ['叔', 6]], 伊斯兰: [['长', 34], ['次', 20], ['幼', 8], ['弟', 24], ['侄', 14]], 中国: [['长', 46], ['次', 16], ['幼', 8], ['弟', 10], ['侄', 9], ['孙', 7], ['养', 4]], 日本: [['长', 40], ['次', 14], ['弟', 16], ['养', 18], ['侄', 8], ['孙', 4]], 其他: [['长', 48], ['次', 14], ['弟', 16], ['侄', 10], ['孙', 8], ['幼', 4]] };
const wayOf = reg => WAY[reg] || (/草原|吐蕃/.test(reg) ? WAY.草原 : /阿拉伯|奥斯曼|波斯|近东/.test(reg) ? WAY.伊斯兰 : /中国|朝鲜|越南/.test(reg) ? WAY.中国 : WAY.其他);
/** 挑一位亲属接位。base 为最后一位留名的君主，k 为前任的 {base, g 辈分, side 旁支, used 用过的叫法}；age 为前任去世时的年纪。返回 {n, rel, age, kin} */
export function kinsman(R1, base, k, reg, age) {
  const o = k || { base, g: 0, side: false, used: [] }, S = wayOf(reg || '').filter(([w]) => age >= 24 || !'长次幼'.includes(w) || (w === '长' && age >= 18)).filter(([w]) => w !== '孙' || age >= 50).filter(([w]) => w !== '叔' || (o.g === 0 && age < 40)).map(([w, v]) => [w, age < 24 && w === '长' ? v * .3 : age > 60 && w === '弟' ? v * .4 : v]);
  let z = R1.f() * S.reduce((s, x) => s + x[1], 0), w = S[0][0]; for (const [a, v] of S) { w = a; if ((z -= v) < 0) break; }
  const g = o.g + { 长: 1, 次: 1, 幼: 1, 养: 1, 侄: 1, 孙: 2, 弟: 0, 叔: -1 }[w], side = o.side || w === '侄' || (w === '弟' && o.g > 0 ? o.side : false) || w === '叔'; const want = { 长: '之子', 次: '次子', 幼: '幼子', 养: '养子', 侄: '之侄', 孙: '之孙', 弟: '之弟', 叔: '之叔' }[w], pool = NAME[g] || [`${num(g)}世孙`, `${num(g)}世族孙`, `${num(g)}世从孙`]; const free = pool.filter(x => !o.used.includes(x)); let t;
  if (!o.g && !o.side && free.includes(want)) t = want; else { const far = /侄|堂|族|从|养/; t = free.find(x => far.test(x) === (side || w === '弟' && g > 0 && !!o.used.length)) || free[0] || `${num(Math.max(2, o.used.length + 1))}传后人`; }
  const rel = { 长: '儿子', 次: '次子', 幼: '幼子', 养: '养子', 侄: '侄子', 孙: '孙子', 弟: '弟弟', 叔: '叔父' }[w], old = clamp(Math.round(age + { 长: R1.gauss(-25, 4), 次: R1.gauss(-28, 5), 幼: R1.gauss(-36, 5), 养: R1.gauss(-24, 6), 侄: R1.gauss(-22, 7), 孙: R1.gauss(-48, 5), 弟: R1.gauss(-6, 3), 叔: R1.gauss(14, 5) }[w]), 5, 58);
  return { n: o.base + t, rel, age: old, kin: { base: o.base, g, side, used: [...o.used, t] } };
}
