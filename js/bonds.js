// 人物之间的关系：谁认识谁、交情有多深、有没有仇。写明的取自 data/bonds.json；没有写明的，由共同跟过的君主和指定的继承人推出来
let LIST = [], P = new Map(), adj = null, under = null; const memo = new Map(), NONE = Object.assign(new Map(), { foe: [] });
export const KIND = { 亲: '亲人', 妻: '夫妻或恋人', 义: '结拜兄弟', 师: '师徒', 友: '朋友', 遇: '赏识和报答', 僚: '同事', 识: '旧相识', 君: '君臣', 仇: '有仇' };
const TWO = { 亲: '是亲人', 妻: '是夫妻或恋人', 义: '是结拜兄弟', 师: '是师徒', 友: '是朋友', 遇: '互相信任', 僚: '是同事', 识: '是旧相识', 君: '是君臣', 仇: '有仇' };
/** 说明开头本身就是称呼（父女、结拜兄弟……）的，直接接在“两人是”后面；以“一起、从小、在某地”开头的，接在“两人”后面 */
const NOUN = /^([^是成过]{0,9}的)?(亲生|亲|堂|表|异姓|同族|同母|同父|结拜|远房|多年|老|好|军校|黄埔|长期|前后两代)*(夫妻|恋人|父子|父女|母子|母女|兄弟|兄妹|姐弟|姐妹|叔侄|祖孙|亲戚|舅舅和外甥|姐夫和小舅子|妻弟和姐夫|继父和继子|养父和养子|外公和外孙|嫂子和小姑|义父和义子|主君和家臣|岳父和女婿|父亲和子女|法老|朋友|好友|同学|同乡|同志|主仆|搭档|老乡|战友|师兄弟|师徒)(，|$)/, VERB = /^(一起|年轻时|早年|从小|小时候|少年时|同是|都是|都在|同在|曾经|互相|先后|原来|本来|从起兵|在|订过亲|相爱|结拜过|见过|换过|常常)/;
/** 把两人的关系写成一句话，写明是历史上的事，还是原著里的事 */
export function told(a, b, t, w) { const p = P.get(a), q = P.get(b); if (!p || !q || !w) return ''; const h = p.fic || q.fic ? '原著里' : '历史上'; return w.startsWith(p.n) || w.startsWith(q.n) || w.startsWith('两人') ? `${h}，${w}。` : t !== '仇' && NOUN.test(w) ? `${h}两人是${w}。` : t !== '仇' && VERB.test(w) ? `${h}两人${w}。` : `${h}两人${TWO[t] || '认识'}：${w}。`; }
/** 交情的深浅，用来在界面上写成一个词 */
export const deep = s => s >= 80 ? '生死之交' : s >= 65 ? '交情很深' : s >= 50 ? '交情不错' : '认识';
export const setBonds = l => { LIST = l || []; adj = null; memo.clear(); };
export const bondCount = () => LIST.length;
export const setBondPeople = m => { P = m; under = null; memo.clear(); };
/** 新建或删去人物以后，推出来的关系要重算 */
export const resetTies = () => { under = null; memo.clear(); };
function index() {
  if (!adj) { adj = new Map(); for (const [a, b, t, v, w] of LIST) for (const [x, y] of [[a, b], [b, a]]) { let l = adj.get(x); if (!l) adj.set(x, l = []); l.push([y, t, v, w]); } }
  if (!under) { under = new Map(); for (const q of P.values()) { for (const l of q.lord || []) { let s = under.get(l); if (!s) under.set(l, s = []); s.push(q); } if (q.heir?.id) { const k = '嗣' + q.heir.id; let s = under.get(k); if (!s) under.set(k, s = []); s.push(q); } } }
}
/** 某人的所有关系：Map(对方编号 → { s 交情, t 类型, w 说明, x 表里写明的, h 仇怨, hw 仇的说明 })；附 foe = [[编号, 仇怨], …] */
export function tiesOf(id) {
  let m = memo.get(id); if (m) return m; const p = P.get(id); if (!p) return NONE; index(); m = new Map(); memo.set(id, m); const at = o => { let z = m.get(o); if (!z) m.set(o, z = { s: 0, t: '', w: '', h: 0, hw: '' }); return z; };
  for (const [o, t, v, w] of adj.get(id) || []) { if (!P.has(o)) continue; const z = at(o); if (v < 0) { if (-v > z.h) { z.h = -v; z.hw = w; } } else if (v > z.s) { z.s = v; z.t = t; z.w = w; z.x = 1; } }
  const infer = (o, t, v, w) => { if (o === id || !P.has(o)) return; const z = at(o); if (!z.s) { z.s = v; z.t = t; z.w = w; } };
  if (p.heir?.id && P.has(p.heir.id)) infer(p.heir.id, '亲', 66, `${P.get(p.heir.id).n}是${p.n}选定的继承人`); for (const q of under.get('嗣' + id) || []) infer(q.id, '亲', 66, `${p.n}是${q.n}选定的继承人`);
  for (const l of p.lord || []) { const q = P.get(l); if (q) infer(l, '君', 58, `${p.n}在${q.n}手下做过事`); } for (const q of under.get(id) || []) infer(q.id, '君', 58, `${q.n}在${p.n}手下做过事`);
  for (const l of p.lord || []) { const q = P.get(l); if (q) for (const r of under.get(l) || []) if (Math.min(r.r[1], p.r[1]) - Math.max(r.r[0], p.r[0]) >= 4) infer(r.id, '僚', 40, `${p.n}和${r.n}都在${q.n}手下做过事`); }
  m.foe = []; for (const [o, z] of m) if (z.h) m.foe.push([o, z.h]); return m;
}
export const tie = (a, b) => tiesOf(a).get(b) || null;
