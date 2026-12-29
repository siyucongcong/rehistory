// 地图范围与年代：把世界图上的各区合成常用的地图范围；并给出某一年的各国、省区与地图场景
import { W, nameAt, nodeOf, spot } from './world.js'; import { graph, graphAt, worldGraph, ERA_IDX } from './graph.js';

/** [组, [[号, 名, 所含（区域名或区号，前缀 - 为剔除）]…]] */
export const TH = [
  ['世界', [['all', '全世界', ''], ['old', '亚欧非大陆', '东亚 中亚 北亚 南洋 南亚 西亚 北非 非洲 西欧 中欧 南欧 北欧 东欧'], ['new', '南北美洲', '北美 中美 南美'], ['at', '大西洋两岸', '西欧 中欧 南欧 北欧 mc 北美 中美 南美']]],
  ['亚洲', [['ea', '东亚（含蒙古、西域、青藏）', '东亚 mb mo db xy qc sg'], ['cn', '中国腹地', 'gz zy hb yj sd jh jn jc bs ln mn dq hx ld'], ['jp', '日本', 'jw je'], ['kr', '朝鲜半岛和辽东', 'kr ld nz'], ['st', '草原和西域', 'mb mo db sb ws xy qc sg kz af hx tb nz ld yj gz vg st'], ['se', '东南亚', '南洋'], ['sa', '印度和南亚', '南亚 af']]],
  ['欧洲和西亚', [['wa', '西亚和中亚', '西亚 中亚 eg'], ['ne', '近东（西亚、埃及、希腊）', '西亚 eg gr cp'], ['md', '地中海沿岸', 'hi fr it bk gr cp an sy eg lb tn al mc'], ['eu', '欧洲', '西欧 中欧 南欧 北欧 东欧'], ['em', '欧洲和地中海', '西欧 中欧 南欧 北欧 东欧 an sy ca iq md eg lb tn al mc'], ['we', '西欧和中欧', '西欧 中欧 it'], ['ee', '东欧和南俄', '东欧 hu bk cp kz'], ['ae', '爱琴海两岸（希腊和小亚细亚）', 'gr cp an'], ['ns', '北海沿岸（不列颠、北欧和法德北部）', 'br nl we.dk we.zl we._sk we._no brg got sve we.ha we.hb we.ws we.kl we.mz we.hs we.nm we.br we.aj we.pr we.pi we.ch we.lr we.or'], ['ir', '伊朗、两河和中亚', 'kh fs md iq sg af']]],
  ['非洲', [['af', '非洲', '北非 非洲'], ['hf', '尼罗河和东非', 'eg nb et so sw ym hj'], ['sf', '南部非洲', 'zb zl mg sw cg']]],
  ['美洲', [['na', '北美', '北美 nw -gl'], ['mx', '墨西哥和中美洲', '中美'], ['la', '南美', '南美 pn']]],
  ['大洋洲', [['oc', '大洋洲和太平洋', '大洋 -hw jv bo ml ph'], ['hw', '夏威夷群岛', 'hw']]]
];
export const THN = Object.fromEntries(TH.flatMap(([, L]) => L.map(([k, n]) => [k, n]))); THN.self = '自选区域';
/** 说“统一了哪里”时用的叫法：自由编排按地图范围，历史战局按所用的地图 */
export const LANDN = { ...THN, all: '世界', cn: '中国', ea: '东亚', kr: '朝鲜半岛', sa: '印度和南亚', ne: '近东', md: '地中海', em: '欧洲和地中海', ee: '东欧', ae: '爱琴海两岸', ns: '北海沿岸', ir: '伊朗、两河和中亚', self: '选定的区域' };
export const MAPN = { cn: '中国', jp: '日本', eu: '欧洲和近东', wa: '西亚、中亚和印度', ow: '亚欧非大陆', am: '南北美洲', kr: '朝鲜半岛', se: '东南亚', ne: '近东', we: '西欧', st: '草原', hf: '尼罗河和东非', sf: '南部非洲', mx: '中美洲', hw: '夏威夷群岛', na: '北美', at: '大西洋两岸' };
/** 旧分图之号 → 今之疆场 */
export const OLDTH = { cn: 'cn', jp: 'jp', eu: 'em', wa: 'wa', ow: 'old', am: 'new', kr: 'kr', se: 'se', ne: 'ne', we: 'we', st: 'st', hf: 'hf', sf: 'sf', mx: 'mx', hw: 'hw', na: 'na', at: 'at' };
const zc = {};
/** 疆场所含之州；全世界为 null */
export function zoneOf(k) { if (k === 'all' || !THN[k] || k === 'self') return null; if (zc[k]) return zc[k]; const d = TH.flatMap(t => t[1]).find(t => t[0] === k)[2].split(' '), yes = new Set(d.filter(x => x[0] !== '-')), no = new Set(d.filter(x => x[0] === '-').map(x => x.slice(1))), s = new Set(), R = new Set(W.r.map(r => r.id)), one = p => !R.has(p.id); /* 个别州号和地区号相同，那时只当地区讲 */ for (const p of W.p) { const r = W.r[p.r]; if ((yes.has(r.sec) || yes.has(r.id) || (one(p) && yes.has(p.id))) && !no.has(r.id) && !(one(p) && no.has(p.id))) s.add(p.i); } return zc[k] = s; }

// —— 某年之列国与政区 ——
export const stateOf = (i, y) => { const n = nodeOf(y), k = n ? n.own[i] : -1; return k >= 0 ? n.st[k] : null; };
/** 同国同政区之州（政区无考者只此一州） */
export function subOf(i, y) { const a = nameAt(i, y), n = nodeOf(y), k = n?.own[i] ?? -1; if (!a.s) return [i]; const out = []; for (const p of W.p) if ((n?.own[p.i] ?? -1) === k && nameAt(p.i, y).s === a.s) out.push(p.i); return out; }
export function landOf(i, y) { const n = nodeOf(y), k = n?.own[i] ?? -1; if (k < 0) return [i]; const out = []; n.own.forEach((o, j) => { if (o === k) out.push(j); }); return out; }
const sc = new Map(); globalThis.I18N?.change(() => sc.clear()); /* 换语言后，同名地方的记号不同，要重新归拢 */
/** 直辖市、广域市之类只说明级别，不是哪一片地方的名字，图上不写 */
const RANK = /^((直辖|院辖|广域|特别)市|特别行政区)$/, bare = s => s.replace(/(大公国|苏丹国|共和国|酋长国|王国|公国|帝国|汗国|王朝|诸部|诸邦|诸国|国)$/, '');
/** 一级政区之名应落何处。隔开的几块分别看：最大的一块必写，其余够大才写 */
export function subsAt(y) {
  if (sc.has(y)) return sc.get(y); const n = nodeOf(y), g = new Map(); for (const p of W.p) { const s = nameAt(p.i, y).s; if (!s || RANK.test(s)) continue; const k = (n?.own[p.i] ?? -1) + '/' + s; let o = g.get(k); if (!o) g.set(k, o = { n: s, L: [], st: n?.st[n.own[p.i]]?.n || '' }); o.L.push(p); }
  const out = []; for (const { n: nm, L, st } of g.values()) { if (L.length < 2 || st && (st.includes(nm) || bare(nm) === bare(st))) continue; /* 和国名重复的不再写一遍 */ const S = new Set(L.map(p => p.i)), C = []; let tot = 0; for (const s of S) { S.delete(s); const q = [s]; let a = 0; const go = i => { if (S.delete(i)) q.push(i); }; for (let h = 0; h < q.length; h++) { a += W.p[q[h]].area || 1; W.touch[q[h]].forEach(go); for (const { to, e } of W.adj[q[h]]) if (e.t !== '海' || e.d < 3.2) go(to); } tot += a; C.push([a, q]); }
    C.sort((a, b) => b[0] - a[0]).forEach(([a, q], i) => { if (q.length > 1 && (!i || a > tot * .28)) out.push({ n: nm, st, ...spot(q.map(j => W.p[j]), [...nm].length) }); }); } sc.set(y, out); return out;
}
/** 图上画不画长城：只画明长城，1474 年大修延绥边墙以后才有 */
const walled = y => y != null && y >= 1474 && y < 1912 ? W.wall : null;
/** 自由布子之场景 */
export function worldScene(y, zone) { const n = nodeOf(y), none = []; return { key: 'world', mem: W.p.map(p => !zone || zone.has(p.i) ? [p.i] : none), seat: W.p.map(p => p.i), name: i => nameAt(i, y), sub: j => (n?.own[j] ?? -1) + '/' + nameAt(j, y).s, subs: subsAt(y), bg: n ? { of: n.own, st: n.st } : null, any: true, wall: walled(y), dim: !!zone }; }
/** 剧本之场景：旧州落于世界图上诸细州，局外压暗。w 为剧本，其战场以外的州也算局外 */
export function graphScene(key, y, w) { const g = graphAt(key, y), z = w?.zone ? new Set(w.zone) : null, x = w?.shut ? new Set(w.shut) : null; return { key, mem: g.nodes.map(q => (z ? z.has(q.id) : !x?.has(q.id)) ? q.m : []), seat: g.nodes.map(q => q.seat), name: i => ({ n: g.nodes[i].n, s: '' }), bg: null, any: false, wall: walled(y) }; }
const gc = new Map();
/** 推演用图，按年与疆场留存 */
export function worldOf(y, zone) { const k = y + '/' + (zone ? [...zone].sort((a, b) => a - b).join() : ''); let g = gc.get(k); if (!g) { if (gc.size > 6) gc.delete(gc.keys().next().value); gc.set(k, g = worldGraph(y, zone)); } return g; }
export { graph, graphAt, ERA_IDX };
/** 局外列国各守其土：兵将之分依国之大小与其主之才 */
export function natCfg(y, zone, king, camps, pass) {
  const n = nodeOf(y); if (!n) return null; const c = new Array(n.st.length).fill(0); n.own.forEach((o, i) => { if (o >= 0 && (!zone || zone.has(i))) c[o]++; });
  return { of: Array.from(n.own), st: n.st.map((s, i) => { const k = s.kid ? king(s.kid) : null; return { n: s.n, g: Math.round(Math.max(56, Math.min(80, 58 + 3.2 * Math.log2(Math.max(1, c[i])) + (k != null ? (k - 66) * .3 : 0)))), tribe: s.tribe ? 1 : 0, cap: s.cap ?? -1, ...(camps && s.n in camps ? Array.isArray(camps[s.n]) ? { camp: camps[s.n][0], due: camps[s.n].slice(1) } : { camp: camps[s.n] } : {}), ...(pass && s.n in pass ? { pass: pass[s.n] } : {}) }; }) };
}
/** 沦陷的国家另立一条：光复以后恢复本来的国名。free：[[国名, 阵营, [州号…]]…] */
export function natFree(nat, free) { for (const [n, camp, ids] of free || []) { const k = nat.st.length; nat.st.push({ n, g: 62, tribe: 0, cap: W.by.get(ids[0]), camp }); for (const x of ids) nat.of[W.by.get(x)] = k; } return nat; }
/** 某州历代称谓与所属：同名同国之节点并为一段。[{y, z 迄何节点, n, s, none, q, st}] */
export function annalsOf(i) { const out = []; for (const nd of W.nodes) { const a = nameAt(i, nd.y), k = nd.own[i], st = k >= 0 ? nd.st[k] : null, last = out[out.length - 1]; if (last && last.n === a.n && last.s === a.s && !!last.none === !!a.none && (last.st?.n || '') === (st?.n || '')) { last.z = nd.y; continue; } out.push({ y: nd.y, z: nd.y, n: a.n, s: a.s, none: a.none, q: a.q, st }); } return out; }
