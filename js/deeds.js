// 君臣史实：史书所载君主与臣下之间的大事，按主公归档。推演里到了那位君主自己的年份，就照样发生
let D = {}; const memo = new Map();
/** 收录的君臣大事总数 */
export const deedCount = () => Object.values(D || {}).reduce((n, l) => n + l.length, 0);
export const setDeeds = j => { D = j || {}; memo.clear(); };
/** 某位君主的史实，按年份先后：k 类别，who 人物，to 去向或继任者，at 州号，n 名称，t 白话，src 出处，fx 效果，cond 条件，now 剧本恰从该年开始时也要发生，m 月份（0 为不详） */
export function deedsOf(id) { let l = memo.get(id); if (!l) memo.set(id, l = (D[id] || []).map(([y, now, k, who, to, at, n, t, src, fx, cond, m]) => ({ y, m: m || 0, now, k, who, to, at, n, t, src, fx: fx || null, cond: cond || '' }))); return l; }
