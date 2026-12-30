// 沉浸式 · 编排：把一条史事变成一场小戏——谁的视角、在哪里、演哪一出、对话框里写什么
import { W } from '../js/world.js';
import { COLORS } from '../js/ui.js';

/** 人物所在的风土 → 兵马与城池的样式 */
const REG = { 中国: 'cn', 朝鲜半岛: 'cn', 越南: 'cn', 日本: 'jp', 琉球: 'cn', 草原: 'st', 西域吐蕃: 'st', 南亚: 'me', 波斯中亚: 'me', 阿拉伯: 'me', 奥斯曼: 'me', 埃及: 'me', 两河近东: 'me', 非洲: 'me', 东南亚: 'so', 拉丁美洲: 'so', 大洋洲: 'so' };
const SEC = { 东亚: 'cn', 中亚: 'st', 北亚: 'st', 南洋: 'so', 南亚: 'me', 西亚: 'me', 北非: 'me', 非洲: 'me', 西欧: 'eu', 中欧: 'eu', 南欧: 'eu', 北欧: 'eu', 东欧: 'eu' };
const late = (k, y) => y >= 1912 ? 'mod' : y >= (k === 'cn' ? 1860 : k === 'jp' ? 1868 : k === 'eu' ? 1650 : k === 'me' ? 1800 : 1880) ? 'gun' : k;
/** 某州（细州号）在某年该用哪一套 */
export const styleAt = (j, y) => { const r = W.r[W.p[j]?.r], id = r?.id; return late(['je', 'jw'].includes(id) ? 'jp' : id === 'tb' ? 'st' : SEC[r?.sec] || (y < 1600 ? 'so' : 'eu'), y); };
/** 某人麾下的兵该用哪一套 */
export const styleOf = p => p && Array.isArray(p.y) ? late(REG[p.reg] || 'eu', p.r?.[0] ?? p.y[0] + 35) : null;
const CROWN = k => k === 'mod' ? 'mod' : k === 'eu' || k === 'gun' || k === 'me' ? 'eu' : 'cn';
const ICON = { 集权: 'crown', 科技: 'gear', 官制: 'hat', 法律: 'scales', 工程: 'hammer', 赋税: 'coin', 民生: 'bowl', 商贸: 'cart', 文教: 'book', 外交: 'dove', 军制: 'swords', 民族: 'tent', 土地: 'wheat', 宗教: 'temple' };
const HIT = { 旱: 'drought', 涝: 'flood', 寒: 'cold', 蝗: 'locust', 疫: 'plague', 震: 'quake' };
const C = { 兵: '#a83224', 政: '#8a5a0c', 朝: '#5b2a6b', 才: '#1f6b4a', 交: '#2d6fb3', 灾: '#7a4a22', 乱: '#b8322a', 位: '#a87812', 亡: '#3a3f55', 势: '#1f3f8f' };

/** 沙盘推演的事件。H 由沙盘给出：
 *  ch(i) 印文, col(i) 颜色, cap(i) 首都, own(i) 诸州, lord(i) 首脑 {id,n}, P(id) 人物, y 年份, at(i) 屏幕位置, cellOf(i) 州→细州, face(人) 可画的头像 */
export function cast(l, H) {
  const e = l.e, x = l.x; let f = e.f ?? -1; const pt = i => () => H.at(i), dst = Array.isArray(e.dst) ? e.dst : e.dst != null && e.dst >= 0 ? [e.dst] : [];
  if (e.k === '岁' || e.k === 'end') f = e.k === 'end' ? (e.win >= 0 ? e.win : e.top ?? -1) : H.top(); if (f < 0 && e.k !== 'end') f = dst.length ? H.owner(dst[0]) : H.top();
  const ps = H.P(H.lord(f)?.id), k = f >= 0 && H.lord(f) ? H.style(f) : dst.length ? styleAt(H.cellOf(dst[0]), H.y) : 'cn', cp = f >= 0 ? H.cap(f) : -1, base = cp >= 0 ? cp : dst[0] ?? H.cap(H.top());
  const E = { type: 'book', col: f >= 0 ? H.col(f) : '#56606e', ch: f >= 0 ? H.ch(f) : '', k, k2: k, col2: '#8a8f9c', ch2: '', cap: pt(base), a: pt(base), b: pt(dst[0] ?? base), pts: dst.slice(0, 8).map(pt), home: H.home(f, 9).map(pt), cells: dst.map(H.cellOf), who: f >= 0 ? H.face(H.lord(f)) : null, crown: CROWN(k), w: x.w };
  const o = { E, f, lord: f >= 0 ? H.lord(f) : null, vs: null, vf: -1, mood: 'calm', tag: ['史事', C.势], nodes: dst.slice(), T: 1 };
  const foe = i => { if (i == null || i < 0) return false; E.col2 = H.col(i); E.ch2 = H.ch(i); E.k2 = H.style(i); o.vf = i; const c = H.cap(i); if (c >= 0) { E.to = pt(c); E.from = pt(c); } return c >= 0; }, seen = (...a) => { for (const i of a) if (i != null && i >= 0) o.nodes.push(i); }, all = () => { E.cells = H.own(f).map(H.cellOf); o.wide = 1; }, man = (n, id) => H.face({ n, id }), T = (type, t, c, mood) => { E.type = type; o.tag = [t, C[c]]; if (mood) o.mood = mood; };
  switch (e.k) {
    case 'battle': { foe(e.d); if (e.d < 0) E.k2 = styleAt(H.cellOf(e.dst), H.y); Object.assign(E, { a: pt(e.src), b: pt(e.dst), sea: e.edge === '海', win: e.win, took: e.took, rout: e.rout, siege: e.siege || e.fort > 1.2, cap: e.cap, big: e.na * (H.men || 1) > 8, plan: e.win ? e.sa : e.sd, empty: e.d < 0 && !e.nat, eye: pt(e.dst) }); E.pts = []; if (e.ca && e.caId && e.ca !== '偏将') E.lead = man(e.ca, e.caId); if (e.cd && e.cdId) E.def = man(e.cd, e.cdId); T('battle', e.took ? e.cap ? '攻破都城' : '攻城略地' : e.rout ? '兵败' : e.win ? '围城' : '出兵', '兵', e.win ? 'stern' : 'worry'); o.vs = e.d >= 0 ? H.lord(e.d) : null; o.vm = e.win ? 'worry' : 'happy'; seen(e.src); o.T = 1.25; o.turn = .74; break; }
    case 'reform': E.label = e.r.n.replace(/[《》“”「」]/g, ''); E.icon = ICON[e.r.t] || 'book'; E.part = e.part < 1; all(); T('reform', `改革 · ${e.r.t || '新政'}`, '政', E.part ? 'worry' : 'happy'); o.T = 1.15; break;
    case 'join': case 'wild': case 'adult': { const q = e.who ? { n: e.who, id: e.id } : e.L?.[0] || H.lord(f); E.who2 = man(q.n, q.id); if (e.k === 'wild') T('leave', '部众离散', '朝', 'sad'); else if (e.k === 'adult') { E.old = null; T('crown', '亲政', '位', 'happy'); } else T('come', '来投', '才', 'happy'); o.vs = e.k === 'adult' ? null : q; break; }
    case 'die': E.who2 = man(e.who, e.id); o.vs = { n: e.who, id: e.id }; T('die', '朝中 · 去世', '朝', 'sad'); break;
    case 'slain': E.who2 = man(e.who, e.id); foe(e.by); o.vs = { n: e.who, id: e.id }; T('slain', '将领战死', '兵', 'sad'); break;
    case 'lordfall': E.who2 = null; E.who = man(e.who, H.lord(f)?.n === e.who ? H.lord(f).id : H.idOf(f, e.who)); E.lord = 1; foe(e.by); o.lord = { n: e.who, id: E.who.id }; T('slain', '君主阵亡', '亡', 'sad'); o.vs = e.by >= 0 ? H.lord(e.by) : null; break;
    case 'purge': E.who2 = man(e.who, e.id); o.vs = { n: e.who, id: e.id }; o.vm = 'shock'; T('purge', '朝中 · 诛杀', '朝', 'angry'); break;
    case 'feud': E.who2 = man(e.who, e.id); E.via = man(e.foe, e.foeId); E.gone = e.out; o.vs = { n: e.who, id: e.id }; o.vm = 'angry'; T('feud', '朝中 · 不和', '朝', 'worry'); break;
    case 'leave': E.who2 = man(e.who, e.id); o.vs = { n: e.who, id: e.id }; o.vm = 'sad'; T('leave', '辞官', '朝', 'worry'); break;
    case 'defect': E.who2 = man(e.who, e.id); foe(e.to); o.vs = { n: e.who, id: e.id }; T('leave', '叛投', '朝', 'angry'); seen(H.cap(e.to)); break;
    case 'court': { E.who2 = man(e.who, e.id); if (e.via) E.via = man(e.via, e.viaId); o.vs = { n: e.who, id: e.id }; const t = e.to >= 0 && foe(e.to); if (t) seen(H.cap(e.to)); E.big = e.q >= 84; E.res = e.res; E.stay = e.res === '留'; if (e.res === '来') T('come', t ? '劝降' : '求贤', '才', 'happy'); else if (t) T('lobby', '游说', '才', 'worry'); else { const c = E.cap; E.to = () => { const [X, Y] = c(); return [X + 170, Y + 34]; }; E.col2 = '#8a8f9c'; T('lobby', '求贤', '才', 'worry'); } break; }
    case 'captive': E.who2 = man(e.who, e.id); { const c = cp; if (foe(e.by)) E.from = pt(c); else E.to = E.from = null; } E.come = e.come; o.vs = { n: e.who, id: e.id }; o.vm = e.come ? 'calm' : 'angry'; seen(H.cap(e.by)); T('captive', '被俘', '兵', 'worry'); break;
    case 'ally': foe(e.to); o.vs = H.lord(e.to); o.vm = 'happy'; seen(H.cap(e.to)); T('ally', '结盟', '交', 'happy'); break;
    case 'refuse': foe(e.to); o.vs = H.lord(e.to); seen(H.cap(e.to)); T('refuse', '遣使', '交', 'worry'); break;
    case 'peace': case 'snub': foe(e.to); E.no = e.k === 'snub'; o.vs = H.lord(e.to); o.vm = E.no ? 'angry' : 'calm'; seen(H.cap(e.to)); T('peace', E.no ? '求和被拒' : '求和', '交', 'worry'); break;
    case 'betray': case 'rupture': foe(e.to); o.vs = H.lord(e.to); o.vm = 'angry'; seen(H.cap(e.to)); T(e.k === 'betray' || e.how === '背' ? 'betray' : 'war', '毁约', '交', 'stern'); break;
    case 'submit': foe(e.to); E.man = 1; E.glad = 1; o.vs = H.lord(e.to); o.vm = 'happy'; seen(H.cap(e.to)); T('submit', '归附', '交', 'worry'); o.turn = .55; break;
    case 'yield': E.col2 = E.col; E.ch2 = E.ch; E.wild = 1; E.glad = 1; E.to = E.cap; T('submit', '献城归附', '兵', 'happy'); o.turn = .5; break;
    case 'cede': foe(e.to); T('retreat', '弃城撤退', '兵', 'worry'); o.vs = H.lord(e.to); o.turn = .6; break;
    case 'declare': case 'enter': case 'drawn': { const t = e.L?.[0] ?? e.by; if (typeof t === 'number' && t >= 0 && foe(t)) { o.vs = H.lord(t); seen(H.cap(t)); } else E.to = null; T('war', e.k === 'declare' ? '宣战' : '参战', '兵', 'stern'); break; }
    case 'aim': E.label = e.n || '定策'; if (e.d != null && typeof e.d === 'number') foe(e.d); all(); T('aim', '国策', '势', 'stern'); break;
    case 'move': case 'capital': case 'exile': { const a = e.k === 'exile' ? base : e.dst; E.a = pt(a); E.b = pt(e.to); E.eye = pt(e.to); E.burn = e.k === 'capital'; E.sea = e.k === 'exile'; seen(a, e.to); if (e.by >= 0) { E.col2 = H.col(e.by); o.vf = e.by; o.vs = H.lord(e.by); o.vm = 'happy'; } T('move', e.k === 'move' ? '迁都' : e.k === 'exile' ? '流亡海外' : '都城失守', e.k === 'move' ? '政' : '亡', e.k === 'move' ? 'calm' : 'sad'); o.turn = .72; break; }
    case 'calm': if (e.how === '发兵弹压') { E.no = e.no; T('quell', '弹压', '乱', 'stern'); } else T('relief', e.how === '赈抚' ? '开仓放粮' : '减免赋税', '政', e.no ? 'worry' : 'happy'); break;
    case 'revolt': T('revolt', '民变', '乱', 'angry'); break;
    case 'disaster': E.col2 = E.col; T(HIT[e.kind] || 'drought', `天灾 · ${{ 旱: '大旱', 涝: '水灾', 寒: '严寒', 蝗: '蝗灾', 疫: '瘟疫', 震: '地震' }[e.kind] || ''}`, '灾', 'worry'); break;
    case 'dearth': all(); T('famine', '饥荒', '灾', 'worry'); break;
    case 'split': { const g = e.g ?? H.owner(dst[0]); if (g != null && g >= 0) { E.col2 = H.col(g); E.ch2 = H.ch(g); E.k2 = H.style(g); } E.who2 = man(e.who, e.id); o.vs = { n: e.who, id: e.id }; o.vm = 'stern'; T('split', '自立', '乱', 'angry'); o.turn = .45; break; }
    case 'succeed': E.old = man(e.old, e.oid); E.who2 = man(e.nx, e.id); E.grab = !!e.by || ['弑', '篡'].includes(e.how); o.lord = { n: e.nx, id: e.id }; all(); T('crown', k === 'mod' ? '权力交接' : '新君继位', '位', 'calm'); break;
    case 'usurp': E.old = man(e.old, H.idOf(f, e.old)); E.who2 = man(e.who, e.id); E.grab = !e.shi; o.lord = { n: e.who, id: e.id }; all(); T('crown', '夺位', '位', 'sly'); break;
    case 'reign': if (e.who) { E.who2 = man(e.who, e.id); o.lord = { n: e.who, id: e.id }; } T('crown', '更换君主', '位'); break;
    case 'fall': E.at = pt(e.dst); foe(e.by); if (e.by < 0) E.noflag = 1; seen(cp); o.vs = e.by >= 0 ? H.lord(e.by) : null; o.vm = 'happy'; E.stamp = e.how === '降' ? '降' : '亡'; T('fall', '国家灭亡', '亡', 'sad'); o.T = 1.15; o.turn = .5; break;
    case 'capit': case 'treaty': case 'quit': foe(e.by); E.sign = e.k !== 'capit'; E.stamp = e.k === 'capit' ? '降' : '和'; o.vs = e.by >= 0 ? H.lord(e.by) : null; all(); T('yield', e.k === 'capit' ? '投降' : e.k === 'treaty' ? '战败求和' : '退出战争', '亡', 'sad'); break;
    case 'restore': case 'freed': case 'return': E.at = pt(dst[0] ?? base); E.stamp = e.k === 'return' ? '起' : '复'; T('rise', e.k === 'return' ? '东山再起' : '光复', '势', 'happy'); o.turn = .3; break;
    case 'annal': E.pts = dst.slice(0, 8).map(pt); if (e.d >= 0) foe(e.d); E.at = pt(dst[0] ?? base); E.stamp = '立'; T(e.how === '未' || !dst.length ? 'book' : 'rise', '天下大势', '势'); break;
    case 'shi': case 'unshi': E.icon = null; T('book', '史书所载', '势'); if (e.hk) { const m = kind(e.n + '。' + e.t, e.n, e.hk); if (['build', 'reform', 'quake', 'mourn', 'sail'].includes(m.type)) Object.assign(E, m); } E.label = e.n; break;
    case 'fate': { const z = e.kind; T({ 祥瑞: 'bless', 大疫: 'plague', 旱蝗: 'locust', 增兵: 'muster', 赐金: 'gold', 暴毙: 'die', 赐贤: 'come', 结盟: 'ally', 反目: 'betray', 民变: 'revolt', 游说: 'come' }[z] || 'bless', '天意', '势', ['祥瑞', '增兵', '赐金', '赐贤', '结盟'].includes(z) ? 'happy' : 'worry'); if (e.to != null && foe(e.to)) seen(H.cap(e.to)); if (['ally', 'betray'].includes(E.type) && !E.to) E.type = 'bless'; if (E.type === 'come') { E.from = null; E.who2 = e.who ? man(e.who, e.id) : E.who; } if (['plague', 'locust'].includes(E.type)) { E.pts = E.home.slice(0, 5); all(); } if (!dst.length) all(); break; }
    case 'end': T('end', '终局', '势', 'happy'); if (f >= 0) all(); break;
    case '岁': T('year', '岁末', '势'); E.cells = []; o.whole = 1; o.T = .8; break;
  }
  if (!E.to && ['ally', 'peace', 'refuse', 'betray', 'submit', 'lobby'].includes(E.type)) { const c = E.cap; E.to = () => { const [X, Y] = c(); return [X + 170, Y + 30]; }; } if (cp >= 0) seen(cp); return o;
}

// —— 史实里的事件：看名目和说明，认出该演哪一出 ——
const RX = [
  ['mourn', /屠杀|惨案|种族灭绝|集中营|原子弹|大饥荒|严重饥荒|殉难|清洗|黑奴|奴隶贸易|遇难/, '哀', '亡', 1], ['quake', /地震|海啸|火山/, '地震', '灾', 1], ['plague', /瘟疫|鼠疫|黑死病|天花|流感|疫情/, '瘟疫', '灾', 1], ['flood', /洪水|水灾|决口|大水/, '水灾', '灾', 1], ['famine', /饥荒|大饥/, '饥荒', '灾', 1],
  ['crown', /称帝|即位|继位|登基|加冕|称王|称汗|称皇帝|复辟|摄政|亲政|当选|就任|辅政|禅让/, '即位', '位'], ['purge', /政变|之变|被杀|处死|诛|鸩/, '朝中变动', '朝'], ['split', /独立|自立|割据|分裂|分家|三家分/, '分立', '乱'], ['revolt', /巴士底狱|起义|起兵|暴动|革命|民变|叛乱|之乱|造反|兵变|内战/, '动乱', '乱'],
  ['aim', /教禁|禁教|海禁|禁令|禁烟|处死|斩首/, '政令', '政'], ['reform', /变法|改革|新政|维新|颁布|法典|宪法|科举|均田|推行|废除|改制|令$|立宪/, '改革', '政'], ['ally', /会盟|同盟|联盟|建交|联姻|和亲|条约|和约|之约|协定|议和|结盟|通好|遣使|访华|册封|受封|会议|公约/, '外交', '交'], ['sail', /下西洋|航海|环球|出海|航行|抵达|到达|登陆日本|东渡|开埠|黑船/, '远航', '势'], ['move', /迁都|东迁|南迁|西迁|北迁/, '迁都', '政'],
  ['fall', /灭亡|亡国|覆灭|被灭|陷落|沦陷|攻灭|崩溃|瓦解|解体/, '覆亡', '亡'], ['rise', /建国|建立|成立|立国|统一|复国|中兴|兴起|崛起|回归|收复|奠基|鼎盛/, '兴起', '势'], ['war', /战|攻|征|伐|围|入侵|平定|进军|南下|北上|远征|灭|破|之役/, '征战', '兵'], ['die', /去世|病逝|驾崩|遇刺|病死|自尽/, '去世', '朝'], ['build', /长城|运河|宫|修建|建造|营建|铁路|寺|塔|文字|著|史记|书|印刷|发明|传入|佛|教|学|艺|诗|科学|铸|开凿/, '营造与文教', '政']
];
const PIC = [[/运河|长城|修建|营建|铁路|开凿|宫/, 'hammer'], [/佛|寺|教|塔/, 'temple'], [/发明|科学|技|历法/, 'gear'], [/钱|币|商|税|贸易/, 'coin'], [/田|农/, 'wheat'], [/法|律/, 'scales'], [/兵|军/, 'swords'], [/科举|官/, 'hat']];
const BYK = { 征: 'war', 外: 'ally', 乱: 'revolt', 改: 'reform', 灾: 'drought', 机: 'aim', 投: 'come', 杀: 'purge', 盟: 'ally', 政: 'aim' }, TAGK = { war: ['征战', '兵'], ally: ['外交', '交'], revolt: ['动乱', '乱'], reform: ['改革', '政'], drought: ['天灾', '灾'], aim: ['国策', '势'], come: ['来投', '才'], purge: ['朝中变动', '朝'] };
/** 认一条史实该演哪一出：{type, icon, tag} */
export function kind(text, name = text, k0 = '') { const ic = (PIC.find(([r]) => r.test(name)) || PIC.find(([r]) => r.test(text)) || [0, 'book'])[1]; let m = RX.find(q => q[4] && q[1].test(text)) || (/去世|病逝|驾崩|遇刺/.test(name) ? RX.find(q => q[0] === 'die') : null) || RX.find(q => q[1].test(name)); if (!m && BYK[k0]) { const t = BYK[k0]; return { type: t, icon: ic, tag: TAGK[t] }; } m ||= RX.find(q => q[1].test(text)); return m ? { type: m[0], icon: ic, tag: [m[2], m[3]] } : { type: 'book', icon: ic, tag: ['史事', '势'] }; }

/** 回顾历史里的一条。H 同上，另有：
 *  pol(k) 国家, king(k, 年) 当政者, find(文字) → {k 国, cells 提到的州} */
export function castPast(l, H) {
  const M = l.im || {}, x = l.x, pt = i => () => H.at(i), E = { type: 'book', col: '#1f3f8f', ch: '', k: 'cn', k2: 'cn', col2: '#8a8f9c', ch2: '', pts: [], home: [], cells: [], w: x.w }, o = { E, f: -1, lord: null, vs: null, vf: -1, mood: 'calm', tag: ['史事', C.势], nodes: [], T: 1 };
  const side = k => { const c = H.cap(k); o.f = k; E.col = H.col(k); E.ch = H.ch(k); const w = H.king(k); o.lord = w; E.who = w?.id ? H.face(w) : null; E.k = c >= 0 ? styleAt(c, H.y) : 'cn'; if (c >= 0) { E.cap = pt(c); E.home = H.home(k, 9).map(pt); } return c; }, other = k => { if (k < 0) return -1; const c = H.cap(k, 1); E.col2 = H.col(k); E.ch2 = H.ch(k); E.k2 = c >= 0 ? styleAt(c, H.y) : E.k; o.vf = k; o.vs = H.king(k, 1); return c; };
  if (M.m) { const m = M.m, L = H.sort(m.L), i = L[0], solo = m.to < 0, c = side(solo ? m.from : m.to); if (solo) { E.cap = pt(i); E.ch = H.ch(m.from); } if (!solo && m.from >= 0) other(m.from); const s = c < 0 || c === i || m.k === '新立' || m.k === '代立'; if (c < 0) E.cap = pt(i); E.b = E.at = E.a = pt(i); E.pts = L.slice(0, 8).map(pt); E.cells = m.L.filter(j => !H.fog(j)); E.eye = pt(i); o.nodes = [...L.slice(0, 40), ...(s ? [i] : [c])]; const T = (t, g, q, md) => { E.type = t; o.tag = [g, C[q]]; if (md) o.mood = md; };
    const swap = () => { const a = [E.col, E.ch, E.k]; E.to = E.cap; E.cap = pt(L[0]); [E.col, E.ch, E.k] = m.from >= 0 ? [E.col2, E.ch2, E.k2] : ['#8a8f9c', '', E.k]; [E.col2, E.ch2, E.k2] = a; E.glow = a[0]; E.wild = m.from < 0; E.plain = 1; };
    if (solo) T('leave', '政权退出', '势'), E.who2 = null; else if (m.k === '新立' || m.k === '代立') { E.stamp = '立'; T('rise', m.k === '新立' ? '立国' : '改朝换代', '势', 'happy'); } else if (m.k === '改号') { E.stamp = '改号'; T('rise', '改换国号', '政'); } else if (m.k === '灭亡' && H.y < 1900 && !H.soft(m.from)) { E.col3 = E.col; const a = [E.col, E.ch, E.k]; [E.col, E.ch, E.k] = [E.col2, E.ch2, E.k2]; [E.col2, E.ch2, E.k2] = a; E.glow = a[0]; T('fall', '攻灭', '兵', 'stern'); o.vm = 'sad'; o.vf = m.from; } else { swap(); T('submit', m.k === '部落' ? '部族迁徙' : '疆域变动', '势', 'stern'); o.vm = 'worry'; } if (solo) { E.type = 'retreat'; E.col2 = null; const q = E.cap; E.cap = () => { const [X, Y] = q(); return [X + 180, Y + 40]; }; o.nodes = L; } return fin(o); }
  if (M.fr) { const { F, s } = M.fr, R = s.routes, c = R.length ? side(R[0].k) : -1; E.routes = R.map(r => ({ p: r.p.map(([X, Y]) => () => H.xy(X, Y)), back: r.back, col: H.col(r.k), ch: H.ch(r.k) })); const o2 = R.find(r => r.k !== R[0].k); if (o2) other(o2.k); const S = s.p.filter(q => q[3]); E.spots = (S.length ? S : s.p.slice(0, 1)).slice(0, 3).map(q => () => H.xy(q[1], q[2])); E.k = styleAt(F.see[0], H.y); const Q = [...R.flatMap(r => r.p), ...s.p.map(q => [q[1], q[2]])]; if (!Q.length) for (const i of F.see) Q.push([W.p[i].x, W.p[i].y]); o.pts = Q; const e0 = S[0] || s.p[0]; E.cap = E.eye = e0 ? () => H.xy(e0[1], e0[2]) : R.length ? E.routes[0].p.at(-1) : pt(F.see[0]); E.type = R.length || E.spots.length ? 'front' : 'war'; if (E.type === 'war') { E.to = null; E.ch ||= '战'; } o.tag = [F.n.length > 8 ? '战局' : F.n, C.兵]; o.mood = 'stern'; o.T = 1.3; if (R.length < 1) o.lord = null; return fin(o); }
  // 只有文字的史事：从文字里找提到的国家、君主和地方
  const z = kind(M.t || '', M.n || '', M.k), at = H.find(M.t || '', M.who); if (at.k >= 0) { const c = side(at.k); if (c >= 0) o.nodes.push(c); if (at.k2 >= 0) { const c2 = other(at.k2); if (c2 >= 0) { E.to = E.from = pt(c2); if (['ally', 'war', 'betray'].includes(z.type)) o.nodes.push(c2); } } } const L = at.cells; if (L.length) { E.pts = L.slice(0, 5).map(pt); E.b = E.at = pt(L[0]); o.nodes.push(...L); E.cells = L.slice(); if (!E.cap || at.k < 0) E.cap = pt(L[0]); } else if (at.k >= 0) { E.cells = H.own(at.k); o.wide = 1; }
  if (M.who && H.P(M.who)) { E.who = H.face({ id: M.who, n: H.P(M.who).n }); o.lord = { id: M.who, n: H.P(M.who).n }; }
  if (z.type === 'mourn') o.lord = o.vs = null, o.f = o.vf = -1;
  Object.assign(E, { icon: z.icon, label: (M.n || '').replace(/[“”]/g, '') }); E.type = z.type; o.tag = [z.tag[0], C[z.tag[1]] || z.tag[1]]; o.mood = { mourn: 'sad', die: 'sad', purge: 'stern', revolt: 'worry', war: 'stern', fall: 'sad', rise: 'happy', reform: 'calm', crown: 'happy' }[z.type] || 'calm'; E.lord = 1; if (!E.cap) { E.cap = H.mid; o.free = 1; }
  // 配不齐角色的戏，换一出演得了的
  const t = E.type; if (t === 'ally' && !E.to) E.type = 'aim', E.icon = 'dove'; if (t === 'war' && E.to && E.cells.length && L.length && at.k >= 0) E.eye = E.b; if (t === 'purge' && !E.who) E.type = 'feud0'; if (t === 'split') { E.col2 = E.col2 === '#8a8f9c' ? COLORS[7] : E.col2; E.type = L.length && at.k >= 0 && at.k2 >= 0 ? 'split' : 'rise'; E.stamp = '立'; } if (t === 'move' && !(L.length > 1)) E.type = 'aim'; if (t === 'move' && L.length > 1) { E.a = pt(L[0]); E.b = pt(L[1]); } if (t === 'crown') E.old = null; if (t === 'die' && !E.who) E.type = 'mourn'; if (t === 'fall') E.noflag = 1; if (E.type === 'crown' && !E.who) E.type = 'rise', E.stamp = '立'; if (E.type === 'purge') { E.type = 'aim'; } if (E.type === 'feud0') E.type = 'book'; if (E.type === 'rise') E.at = E.at || E.cap; if (E.type === 'revolt' && !E.pts.length) E.pts = [E.cap]; if (E.type === 'war' && !E.ch) E.ch = '战'; return fin(o);
}
const fin = o => { const E = o.E; E.cap ||= () => [0, 0]; E.a ||= E.cap; E.b ||= E.cap; E.crown = CROWN(E.k); return o; };

/** 换到所跟随的第 k 方的视角：左边总是它的君主，另一方放到右边 */
export function view(o, k, H, past) {
  if (!o || !(k >= 0) || o.whole || o.f === k || o.E.type === 'end' || /* 只是改了国号，不是被灭 */ past?.k === '改号') return o; const lord = (H.lord || H.king)(k), was = { q: o.lord, f: o.f, m: o.mood }, foe = o.vf === k, him = o.vs && !(lord && (o.vs.id ? o.vs.id === lord.id : o.vs.n === lord.n)) ? o.vs : null;
  if (foe || o.vf >= 0) { o.vs = foe && him ? him : was.q; o.mood = (him ? null : o.vm) || 'calm'; o.vm = him && foe ? o.vm : was.m; o.vf = was.f; } else { o.vs = null; o.vf = -1; } o.f = k; o.lord = lord;
  const E = o.E; if (foe && E.type === 'battle') { o.tag = [E.took ? E.cap ? '都城失守' : '失去领地' : E.rout ? '击退来敌' : E.win ? '被围困' : '抵御进攻', C.兵]; o.mood = E.win || E.took ? 'worry' : 'happy'; } if (foe && past) { const m = past; o.mood = m.dead ? 'sad' : 'worry'; o.vm = 'happy'; o.tag = [m.k === '部落' ? '部族迁徙' : m.dead ? H.soft(k) ? '退出' : '国家灭亡' : m.cap ? '都城易手' : '失去领地', C.兵]; } else if (foe && E.type === 'fall') { o.tag = ['攻灭敌国', C.兵]; o.mood = 'happy'; o.vm = 'sad'; } return o;
}
