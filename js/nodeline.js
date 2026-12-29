// 选历史节点：从上到下一条时间轴，事件分列左右；上面选大陆、跳年代。人物即位、战局、大事、世界大势都在这一条线上
import { db, hit } from './data.js';
import { yr } from './text.js'; import { Y0, Y1 } from './years.js';
import { $, $$, esc, gn, pseal, sheet, debounce } from './ui.js'; import { Slots } from './vlist.js';

export const CONT = [['', '全部大陆'], ['as', '亚洲'], ['eu', '欧洲'], ['af', '非洲'], ['am', '美洲'], ['oc', '大洋洲']];
/** 选了某个大陆，又挑了一条讲全世界的节点时，地图聚焦到哪里 */
export const HOME = { as: 'ea', eu: 'em', af: 'af', am: 'new', oc: 'oc' };
const ZC = { ea: 'as', st: 'as', se: 'as', sa: 'as', wa: 'as', em: 'eu', af: 'af', new: 'am', oc: 'oc' }, tab = s => Object.fromEntries(s.trim().split(/\s*;\s*/).flatMap(l => { const [c, ids] = l.split(':'); return ids.trim().split(/\s+/).map(i => [i, c.trim().split(' ')]); }));
/** 君主节点按所在地区 */
const REG = tab('as: 中国 草原 日本 琉球 朝鲜半岛 越南 东南亚 南亚 波斯中亚 两河近东 阿拉伯; af: 埃及 非洲; as eu: 奥斯曼 拜占庭; eu as: 希腊马其顿 俄罗斯; eu: 罗马 法兰西 不列颠 德意志奥地利 伊比利亚 意大利 低地北欧 东欧巴尔干; am: 北美 拉丁美洲; oc: 大洋洲');
/** 战局按打仗的地方；没写的看所用的地图 */
const WAR = tab(`as af: kadesh arabs; as: cyrus; eu as: xerxes alexander ankara crusade const1453 w490 w100 w222 w1211 w1404 w1590 w1700 w1793 w1860; eu as af: diadochi charlemagne w209 w632 w800 w1260 gw1914 gw1939; eu af: punic triumvir; eu am: usrev w1812 gw1812; eu as am: gw1756; eu as af oc: gw1942`), WMAP = { cn: 'as', jp: 'as', wa: 'as', eu: 'eu', am: 'am', na: 'am' };
/** 世界大势都写到亚洲和欧洲，另外提到的大陆记在这里 */
const MORE = { '-1250': 'af am', '-650': 'af', '-260': 'af', 620: 'af', 1280: 'af', 1492: 'af am', 1763: 'am', 1812: 'af am', 1861: 'am', 1914: 'af oc', 1942: 'af oc', 1962: 'af am', 2026: 'af am oc' };
export function contOf(n) {
  if (n.k === 'map') return ['as', 'eu', ...(MORE[n.y] || '').split(' ').filter(Boolean)]; const rg = REG[n.reg || n.r?.reg]; if (rg) return rg; if (n.k === 'war') { const c = WAR[n.w.id] || (WMAP[n.w.map] ? [WMAP[n.w.map]] : null); if (c) return c; }
  return [...new Set(n.z.map(z => ZC[z]).filter(Boolean))];
}
const PER = [[-1e9, '公元前500年以前', '前500年以前'], [-499, '公元前500年到公元元年', '前500–1年'], [1, '公元1到500年', '1–500年'], [501, '公元501到1000年', '501–1000年'], [1001, '公元1001到1500年', '1001–1500年'], [1501, '1501到1800年', '1501–1800年'], [1801, '1801到1900年', '1801–1900年'], [1901, '1901年至今', '1901年至今']];
const perOf = y => { let k = 0; PER.forEach((p, i) => { if (y >= p[0]) k = i; }); return k; }, KC = { 世界大势: '#1f3f8f', 王朝关头: '#b8322a', 关键战局: '#c07a12', 重要事件: '#23785a', 世界大战: '#6c4aa8' };
/** 卡片各部分的高度，估高用 */
const LH = { top: 52.5, face: 38, name: 18.3, nl: 25, text: 14.2, tl: 22.4 };
let last = ''; // 上次选的大陆

/** 年份换成连续的数（没有公元 0 年），好在两个节点之间按比例算 */
const lin = y => y < 0 ? y + 1 : y, unlin = v => { const n = Math.round(v); return n <= 0 ? n - 1 : n; }, HEAD = .32; // 当前年份对着列表的这个高度
/**
 * items 按年排好；y0 现在看的年份；done(节点, 所选大陆)；go(年份, 停下来了没有) 滚动时间轴时调用。
 * 返回 {sync(年份)}：左边滑块、箭头或重演换了年份，时间轴跟着滚过去
 */
export function pickNode(items, y0, done, go) {
  let cur = y0, A = [], want = -99, rest = 0, V = null, R = [];
  const f = { c: last, g: '', q: '' }, C = new Map(items.map(n => [n.id, contOf(n)])), n = c => items.filter(x => !c || C.get(x.id).includes(c)).length, tip = '搜索名称、人名或年份';
  const d = sheet(`<h2>选择历史节点</h2><div class="find nlf"><div class="seg flow" role="group" aria-label="大陆">${CONT.map(([v, t]) => `<button data-c="${v}" aria-pressed="${v === f.c}">${t}<small>${n(v)}</small></button>`).join('')}</div><div class="nlq"><label class="sr" for="nl-q">${tip}</label><input id="nl-q" type="search" placeholder="${tip}" autocomplete="off"><select id="nl-g" aria-label="节点类型"><option value="">所有类型</option>${[...new Set(items.map(x => x.g))].map(g => `<option value="${g}">${esc(gn(g))}</option>`).join('')}</select></div><nav class="nlp" aria-label="跳到年代">${PER.map((p, i) => `<button data-p="${i}">${p[2]}</button>`).join('')}</nav></div><p class="nlnow" id="nl-n">现在看的是<span></span></p><div class="nlw"><div class="plist nl" id="nl-l" tabindex="-1"></div></div>`, { label: '选择历史节点', cls: 'wide pick' }), box = $('#nl-l', d);
  const face = x => (x.k === 'reign' ? x.who.slice(0, 1) : x.k === 'war' ? x.who.slice(0, 2) : []).map(i => db.map.get(i)).filter(Boolean).map(p => pseal(p)).join('');
  const card = ({ x, who }, side) => `<button class="nc ${side}" data-w="${esc(x.id)}" style="--k:${KC[x.g] || KC.世界大势}" data-y="${x.y}" aria-pressed="${x.y === cur}"><small><b>${yr(x.y)}</b><i>${esc(gn(x.g))}</i></small><span class="nh">${face(x)}<strong>${esc(x.n)}</strong></span><span class="nt">${esc(x.q)}</span>${who.length ? `<em>包含${esc(who.slice(0, 4).map(p => p.n).join('、'))}</em>` : ''}</button>`;
  d.addEventListener('close', () => { V?.stop(); done1(); });
  /** 还没写进页面的一行大约多高：按字数和栏宽估 */
  const tall = (o, one) => { const w = box.clientWidth, slim = matchMedia('(max-width: 699px)').matches, cw = (slim ? w - 54 : one ? Math.min(520, w - 60) : (w - 104) / 2) - 28, f = o.x.k === 'reign' ? 1 : o.x.k === 'war' ? 2 : 0; return LH.top + Math.max(f ? LH.face : 0, Math.ceil(o.x.n.length * LH.name / Math.max(60, cw - (f ? 22 + f * 24 : 0))) * LH.nl) + Math.min(2, Math.ceil(o.x.q.length * LH.text / cw)) * LH.tl + (o.who.length ? 24 : 0); };
  const rowH = r => () => { const [a, b] = r.C.map(o => tall(o, r.m)), slim = matchMedia('(max-width: 699px)').matches; return slim ? a + (b ? b + 10 : 0) + 10 : r.m ? a + 14 + 12 : Math.max(a, b ? b + 26 : 0) + 12; };
  const draw = () => {
    const k = f.q.trim(), L = items.filter(x => (!f.g || x.g === f.g) && (!f.c || C.get(x.id).includes(f.c))).map(x => ({ x, who: k ? [...new Set(x.who)].map(i => db.map.get(i)).filter(p => p && hit(p, k)) : [] })).filter(({ x, who }) => !k || who.length || [x.n, x.q, gn(x.g), yr(x.y)].some(s => s.includes(k) || window.I18N?.has(s, k)));
    V?.stop(); R = []; let h = '', per = -1, buf = [], flip = 0; const line = (C, s, m) => { h += '<div class="nr v"></div>'; R.push({ C, s, m, per }); }, flush = () => { if (!buf.length) return; line(buf, buf.length > 1 ? 'lr' : flip++ % 2 ? 'r' : 'l'); buf = []; };
    for (const o of L) { const y = o.x.y, p = perOf(y); if (p !== per) { flush(); h += per < 0 ? '' : '</section>'; per = p; h += `<section data-per="${p}"><h3><span>${PER[p][1]}</span></h3>`; } if (o.x.k === 'map') { flush(); line([o], 'm', true); } else { buf.push(o); if (buf.length > 1) flush(); } }
    flush(); if (per >= 0) h += '</section>'; box.innerHTML = L.length ? `<div class="nx">${h}</div>` : `<p class="none">${k ? `没有找到和“${esc(k)}”有关的节点。` : '这里还没有这一类节点。'}${f.c || f.g ? '可以换成“全部大陆”和“所有类型”再看。' : ''}</p>`;
    V = new Slots(box, { margin: 700, change: s => { const kept = Math.abs(box.scrollTop - s - want) < 1.5; measure(); if (kept) want = box.scrollTop; } }); $$('.nr', box).forEach((e, i) => { const r = R[i]; r.e = V.add(e, () => r.C.map((o, j) => card(o, r.s[j])).join(''), rowH(r)); }); const has = new Set(L.map(o => perOf(o.x.y))); $$('.nlp button', d).forEach(b => { b.disabled = !has.has(+b.dataset.p); });
  };
  /** 各节点在轴上的位置，年份和滚动位置靠它互相换算 */
  const measure = () => {  const nh = box.clientHeight + 'px'; if (box.style.getPropertyValue('--nh') !== nh) box.style.setProperty('--nh', nh); const t = box.getBoundingClientRect().top - box.scrollTop;  const slim = matchMedia('(max-width: 699px)').matches; A = R.flatMap(r => { const e = r.e.el, q = e.getBoundingClientRect(), y = q.top - t; return r.C.map((o, j) => [r.e.on ? e.children[j].getBoundingClientRect().top - t + (r.m ? 0 : 21) : y + (r.m ? slim ? 0 : 12 : 21 + (j ? slim ? q.height / 2 : 26 : 0)), lin(o.x.y)]); }); };
  const between = (v, a, b) => { if (!A.length) return 0; if (v <= A[0][a]) return A[0][b]; for (let i = 1; i < A.length; i++) if (v <= A[i][a]) { const p = A[i - 1], q = A[i]; return q[a] === p[a] ? q[b] : p[b] + (q[b] - p[b]) * (v - p[a]) / (q[a] - p[a]); } return A.at(-1)[b]; };
  const spy = () => {
    $('#nl-n', d).hidden = !A.length || !!f.q.trim(); $('#nl-n span', d).textContent = yr(cur); for (const e of $$('.nc', box)) { const on = +e.dataset.y === cur; if ((e.getAttribute('aria-pressed') === 'true') !== on) e.setAttribute('aria-pressed', on); }
    const k = perOf(cur); $$('.nlp button', d).forEach(b => { const on = +b.dataset.p === k; if (on && b.getAttribute('aria-pressed') !== 'true') { const n = b.parentElement; n.scrollLeft = b.offsetLeft - n.offsetLeft - (n.clientWidth - b.offsetWidth) / 2; } b.setAttribute('aria-pressed', on); });
  };
  const real = y => Math.max(Y0, Math.min(Y1, y)); // 地图从公元前 1250 年开始，更早的节点都落在那一年
  const place = () => { if (!f.q.trim()) { for (let n = 0; n < 4; n++) { const t = between(lin(cur), 1, 0) - box.clientHeight * HEAD; if (n && Math.abs(t - box.scrollTop) < 1) break; box.scrollTop = t; want = box.scrollTop; V.now(); } want = box.scrollTop; } spy(); }, home = () => { measure(); place(); };
  const settle = () => { clearTimeout(rest); rest = setTimeout(done1, 220); }, done1 = () => { if (!rest) return; clearTimeout(rest); rest = 0; go(cur, true); };
  draw(); home(); new ResizeObserver(() => { if (box.isConnected && box.clientHeight) home(); }).observe(box);
  box.addEventListener('scroll', () => { if (Math.abs(box.scrollTop - want) < 1.5 || f.q.trim() || !A.length || !box.clientHeight) return; want = -99; const y = unlin(between(box.scrollTop + box.clientHeight * HEAD, 0, 1)); if (y !== cur) { cur = y; spy(); go(y, false); } settle(); }, { passive: true });
  d.addEventListener('input', debounce(e => { if (e.target.id === 'nl-q') { f.q = e.target.value; draw(); home(); if (f.q.trim()) { box.scrollTop = 0; V.now(); } } }, 120)); $('#nl-g', d).addEventListener('change', e => { f.g = e.target.value; draw(); home(); });
  d.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.c != null) { last = f.c = b.dataset.c; $$('[data-c]', d).forEach(q => q.setAttribute('aria-pressed', q === b)); draw(); home(); } else if (b.dataset.p) { const r = R.find(r => r.per === +b.dataset.p); if (!r) return; if (f.q.trim()) { for (let n = 0; n < 3; n++) { box.scrollTop += r.e.el.getBoundingClientRect().top - box.getBoundingClientRect().top - 50; V.now(); } return; } cur = r.C[0].x.y; home(); go(cur, true); } else if (b.dataset.w) { d.close(); done(items.find(x => x.id === b.dataset.w), f.c); } });
  return { sync(y) { if (!d.isConnected || y === real(cur)) return; clearTimeout(rest); rest = 0; cur = y; if (box.clientHeight) place(); } };
}
