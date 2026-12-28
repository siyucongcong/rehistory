// 州郡资料：人口、粮食、气候、地势怎么说，数字从哪里来。各页共用
import { W, nameAt, TERR } from './world.js';
import { popOf, popKind, popLine, foodOf, climOf, geoOf, zoneAt, roadAt, eventsAll, EVK, notes } from './land.js';
import { esc, icon, sheet } from './ui.js'; import { yr } from './text.js'; import { lineChart } from './chart.js';

export const KIND = ['史载', '估计', '推算'], KINDT = ['当时的户口记载，或据户数折算', '后世学者的估计', '没有直接记载，由前后年代和邻近地区推算'];
/** 人数，单位万人 */
export const wan = n => n >= 9950 ? `${+(n / 1e4).toFixed(n >= 1e5 ? 0 : 1)} 亿` : n >= 100 ? `${n >= 1000 ? Math.round(n / 10) * 10 : Math.round(n)} 万` : n >= 1 ? `${+n.toFixed(n >= 10 ? 0 : 1)} 万` : `${Math.max(100, Math.round(n * 100) * 100)} 人`;
export const ren = n => wan(n).replace(/ 人$/, ' ') + '人';
const tag = (k, y) => !k && y >= 1900 ? '<i class="kd k0" title="人口普查或官方统计">统计</i>' : `<i class="kd k${k}" title="${KINDT[k]}">${KIND[k]}</i>`;
const foodW = v => v < 1.5 ? '产粮很少' : v < 2.3 ? '粮食偏少' : v < 3.1 ? '粮食够吃' : v < 4 ? '粮食有余' : '产粮重地';
/** 地势险要与否：城防关隘与进出道路合算，与地图“险要”图层同一算法 */
export function holdOf(i, y) { const g = geoOf(y).fort[i]; let h = 0, n = 0; for (const e of W.adj[i]) if (!e.e.far) { h += roadAt(i, e.to, y)?.hard ?? e.e.hard; n++; } return Math.max(0, Math.min(1, .62 * g / 4 + .62 * Math.max(0, (n ? h / n : .8) - .12))); }
const holdW = v => v < .22 ? '无险可守' : v < .4 ? '不难攻下' : v < .58 ? '有险可守' : '易守难攻';
const passes = (i, y) => [...new Set(W.adj[i].map(e => roadAt(i, e.to, y)?.n).filter(Boolean).flatMap(s => s.split('、')))];
const climT = v => { const d = Math.round((v - 1) * 100); return Math.abs(d) < 3 ? '收成和常年差不多' : `收成比常年${d > 0 ? '多' : '少'}约 ${Math.abs(d)}%`; };
/** 小卡上的四行。pop、clim 给推演中的现况，省略则取史料 */
export function landRows(i, y, { pop, clim, cells } = {}) {
  const L = cells?.length ? cells : [i], A = popOf(y), all = L.reduce((s, c) => s + A[c], 0), mean = V => L.reduce((s, c) => s + V[c] * A[c], 0) / Math.max(1e-6, all), P = pop ?? all, F = mean(foodOf(y)), C = clim ?? mean(climOf(y)), z = zoneAt(i), G = geoOf(y), d = P * 1e4 / (L.reduce((s, c) => s + W.p[c].area, 0) * 12388), ps = passes(i, y).slice(0, 3), ex = [G.horse[i] >= 2 ? '出产战马' : '', G.trade[i] >= 2 ? '商路重镇' : '', G.mia[i] >= 2 ? '湿热多瘴气，外来军队容易病倒' : '', G.cold[i] >= 2 ? '冬天严寒，不利外来军队' : ''].filter(Boolean);
  const row = (k, v, s) => `<div><dt>${k}</dt><dd>${v}${s ? `<small>${s}</small>` : ''}</dd></div>`;
  return `<dl class="lc">${row('人口', `约 ${wan(P)}${pop == null ? tag(popKind(i, y), y) : ''}`, `每平方公里 ${d < 1 ? '不到 1' : d < 10 ? +d.toFixed(1) : Math.round(d)} 人`)}${row('粮食', foodW(F), z ? esc(z.farm) : '')}${row('气候', climT(C), z ? `常见灾害：${esc(z.risk)}` : '')}${row('地势', holdW(holdOf(i, y)), [TERR[W.p[i].t], ps.length ? '关隘有' + ps.map(esc).join('、') : '', ...ex].filter(Boolean).join('；'))}</dl>`;
}
/** 一方领地合计：供君主卡用 */
export function estate(L, y) { const P = popOf(y), F = foodOf(y), C = climOf(y), G = geoOf(y); let p = 0, f = 0, h = 0, horse = 0, k = 0, K = [0, 0, 0]; for (const i of L) { const v = P[i]; p += v; f += v * F[i] * C[i]; h += holdOf(i, y); if (G.horse[i] >= 2) horse++; K[popKind(i, y)] += v; } k = K.indexOf(Math.max(...K)); return { pop: p, kind: k, food: foodW(f / Math.max(1e-6, p)), hold: holdW(h / Math.max(1, L.length)), horse }; }
export const estateRow = (L, y) => { const e = estate(L, y); return `<p class="es"><span class="lb">家底</span>人口约 ${wan(e.pop)}，${e.food}，${e.hold}${e.horse ? '，出产战马' : ''}${tag(e.kind, y)}</p>`; };
const SRC = s => esc(s).replace(/([。；])\s*/g, '$1');
/** 资料与依据：人口沿革、粮食、气候、地势，以及当地见于史书的天灾 */
export async function landSheet(i, y) {
  const a = nameAt(i, y), now = nameAt(i, 2026), z = zoneAt(i), L = popLine(i), d = sheet(`<h2>${esc(a.n)}的资料</h2><p class="mut">${now.n !== a.n ? `在今天的${esc(now.n)}一带。` : ''}以下数字用来推算征兵、粮草和攻守，都写明了依据。</p>${landRows(i, y)}<h3>历代人口</h3><div class="lch"></div><p class="mut">本地的数字按所在区域“${esc(W.r[W.p[i].r].n)}”的合计分摊得出。</p><div class="lnt"><p class="mut">正在读取依据……</p></div>`, { label: `${a.n}的资料`, cls: 'land' });
  const lo = Math.floor(Math.log10(Math.max(.02, Math.min(...L.map(q => q[1]))))), hi = Math.ceil(Math.log10(Math.max(...L.map(q => q[1])) * 1.05)), pts = []; for (let t = L[0][0]; t <= 2026; t += 10) pts.push([t, Math.log10(Math.max(.02, popOf(t)[i]))]); pts.push([2026, Math.log10(Math.max(.02, popOf(2026)[i]))]);
  lineChart(d.querySelector('.lch'), { x: [L[0][0], 2026], y: [lo, Math.max(lo + 1, hi)], xf: (v, long) => long ? yr(v) : v < 0 ? `前${-v}` : v || 1, yf: v => wan(10 ** v), series: [{ n: '人口', c: '#1f3f8f', p: pts }], marks: [{ x: y, n: yr(y).replace('公元', ''), left: y > 900 }], h: 190, left: 60, label: `${a.n}历代人口走势` });
  const N = await notes(i, y), box = d.querySelector('.lnt'); if (!N) { box.innerHTML = '<p class="mut">依据没有读取成功，请关掉再点开一次。</p>'; return; }
  const E = eventsAll().filter(e => e[4].includes(i) && e[0] >= y - 60 && e[0] <= y + 60), sec = (h, t) => t ? `<h3>${h}</h3><p>${SRC(t)}</p>` : '';
  box.innerHTML = `${N.pop?.t ? `<h3>人口的依据</h3><p><b>${yr(N.pop.y)}：</b>${SRC(N.pop.t)}</p>` : ''}${sec('粮食', N.food)}${sec('地势、战马和商路', N.geo)}${sec('气候', N.zone)}${E.length ? `<h3>前后六十年见于史书的天灾</h3><ul class="evs">${E.map(e => `<li><b>${yr(e[0])}${e[1] > e[0] ? `至${yr(e[1]).replace('公元', '')}` : ''}</b><span>${esc(e[5])}（${EVK[e[2]]}）：${esc(e[6])}<small>${esc(e[7])}</small></span></li>`).join('')}</ul>` : ''}${N.all?.length ? `<details class="tb"><summary>各个年份的人口和依据</summary><ul class="evs">${N.all.map(q => `<li><b>${yr(q.y)}</b><span>${wan(q.v)}${tag(q.k, q.y)}<small>${SRC(q.t)}</small></span></li>`).join('')}</ul></details>` : ''}`;
}
export const landBtn = i => `<button data-land="${i}">${icon('chart')}详细资料和依据</button>`;
