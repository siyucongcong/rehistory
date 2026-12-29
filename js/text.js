// 大事记文字：把引擎的结构化事件写成现代白话。每句是一串“片段”：字符串，或 {p:人物id,n} {d:州序} {f:势力序,n}，界面据此加上可点的人名、地名。
import { hash } from './rng.js';

const N = '零一二三四五六七八九'.split('');
/** 汉字数字：只用于“第三次”一类固定说法 */
export function cn(n) { n = Math.round(n); if (n < 0) return '负' + cn(-n); if (n < 10) return N[n]; if (n < 20) return '十' + (n % 10 ? N[n % 10] : ''); if (n < 100) return N[n / 10 | 0] + '十' + (n % 10 ? N[n % 10] : ''); return String(n); }
const half = x => x >= 1000 ? Math.round(x / 10) * 10 : x >= 10 ? Math.round(x) : Math.round(x * 2) / 2;
/** 兵数：x 以万计。men → “15 万”“8000”；troops → “15 万人”“8000 人” */
export const men = x => x >= .95 ? `${half(x)} 万` : x >= .095 ? `${Math.round(x * 10) * 1000}` : '几百';
export const troops = x => x >= .95 ? `${half(x)} 万人` : x >= .095 ? `${Math.round(x * 10) * 1000} 人` : '几百人';
/** 比例 → 百分数 */
export const pct = p => p < .01 ? '不到 1%' : `${Math.min(p < 1 ? 99 : 100, Math.round(p * 100))}%`;
export const yr = y => y < 0 ? `公元前${-y}年` : y < 1000 ? `公元${y}年` : `${y}年`;
export const ys = y => y < 0 ? `前${-y}` : `${y}`;
/** 剧本年 + 第几个推演年 → 真实年份：第一个推演年就是开局那一年（没有公元 0 年） */
export const at = (y0, t) => { const y = y0 + Math.max(0, t - 1); return y0 < 0 && y >= 0 ? y + 1 : y; };
export const strip = s => typeof s === 'string' ? s : s.map(x => typeof x === 'string' ? x : x.note ? `（${x.fic ? '原著里' : '史书记载'}：${x.note}）` : x.b || x.n || '').join('');
/** 改革名的引号：名中自带引号或书名号者另作处理 */
export const quo = n => n.startsWith('《') && n.endsWith('》') ? n : /[“”]/.test(n) ? `「${n}」` : `“${n}”`;
/** 甲、乙和丙 */
export const list = a => a.flatMap((x, i) => i ? [i === a.length - 1 ? '和' : '、', x] : [x]);

const PLAN = { 奇袭: '抄小路发动突袭', 火攻: '顺风放火', 水攻: '决堤放水', 断粮: '切断了对方的粮道', 伏击: '设下埋伏', 离间: '用反间计挑拨对方将领', 诈降: '派人诈降', 合围: '四面包围', 攻心: '先瓦解了对方的军心', 坚守: '坚守不出，拖垮了对方', 正攻: '正面强攻', 突骑: '用骑兵冲垮对方中军', 炮击: '集中火炮轰击', 水战: '用水军顺流出击', 招抚: '许以优待劝降', 外交: '先拉拢了对方的盟友', 政略: '先造声势再动手' };
/** 胜负因素：引擎键 → 界面用词 */
export const FXW = { 兵力: '兵力', 将略: '将领', 精锐: '士兵素质', 地利: '地形', 特长: '将领专长', 计谋: '计谋', 天时: '运气' };
export const FXN = Object.keys(FXW);
const WHYF = { 病: '病逝', 卒: '去世', 阵亡: '阵亡', 暴卒: '突然去世' };
export const ROLEW = { 将: '将领', 谋: '谋士', 臣: '大臣', 君: '君主' };
const HIT = { 旱: '发生大旱', 水: '洪水泛滥', 涝: '洪水泛滥', 蝗: '闹蝗灾', 疫: '爆发瘟疫', 寒: '遭遇严寒，庄稼歉收', 震: '发生大地震' };

/** 军事推演的大事记 */
export function annals(W, people) {
  const nodes = W.graph.nodes, used = new Map(), pick = (e, tag, arr) => arr[hash(W.cfg.seed + tag + e.y + (e.f ?? 0) + (e.dst ?? '')) % arr.length], clean = a => a.flat(9).filter(x => x !== '' && x != null);
  const P = (id, n) => id && people.get(id) ? { p: id, n } : n, D = i => ({ d: i, n: nodes[i].n }), F = (i, n) => ({ f: i, n: n || W.fac[i]?.nation || W.fac[i]?.a.n || '' }), M = x => troops(x * W.men);
  /** 计谋一句；首次用到某人的看家本领时附史书依据 */
  const plan = (s, def) => { if (!s) return null; const k = s.id + s.t, c = (used.get(k) || 0) + 1; used.set(k, c); const t = [s.by === '偏将' ? (def ? '守军' : '攻方') : P(s.id, s.by), PLAN[s.t] || s.t]; if (s.txt && c === 1) t.push({ note: s.txt.replace(/。$/, ''), ...(W.people.get(s.id)?.fic ? { fic: 1 } : {}) }); return t; };
  const tribe = n => W.nat?.some(q => q.n === n && q.tribe), some = (L, k = 3) => L.length > k ? [...L.slice(0, k).flatMap((x, i) => i ? ['、', D(x)] : [D(x)]), `等 ${L.length} 个州`] : list(L.map(D));
  /** 乘胜拿下的州，以及对方是否就此灭亡 */
  const tail = e => { const m = e.more || []; return [m.length ? [pick(e, 'mo', ['，随后又拿下', '，接着又攻占']), ...some(m)] : '', e.fall ? tribe(e.fall) ? `，${e.fall}全部归附` : `，${e.fall}就此灭亡` : '']; };
  /** 谁率多少人进攻某地 */
  const go = (e, n) => { const L = F(e.f, e.fn), J = e.join?.length ? ['联合', ...list(e.join.map(i => F(i))), '，'] : ''; return e.self ? [e.fn && e.ca && e.fn !== e.ca ? [L, '的', P(e.caId, e.ca)] : L, J, `亲自率领${n ? ' ' + n : '军队'}`] : e.ca === '偏将' ? [L, J, n ? `派 ${n}` : '派兵'] : [L, J, '派', P(e.caId, e.ca), n ? `率领 ${n}` : '率军']; };
  function battle(e) {
    const dst = D(e.dst), few = e.na < e.nd * .62, big = Math.max(e.na, e.nd) * W.men;
    if (e.d < 0 && e.nat) { const q = e.nat, T = tribe(q), at0 = T ? ['进攻', dst, `的${q}`] : [`进攻${q}的`, dst]; return e.win && e.took ? { w: e.fall && !T ? 3 : 2, t: clean([go(e), ...at0, T ? pick(e, 'nt', ['，打败了他们', '，把他们赶走', '，收服了当地部众']) : pick(e, 'ns', ['，攻占了这里', '，守军投降', '，击溃了守军']), ...tail(e), '。']) } : { w: 1, t: clean([go(e), ...at0, T ? '，对方据险抵抗，只好撤军。' : pick(e, 'nr', ['，守军顽强抵抗，进攻失败。', '，没有攻下。', '，对方援军赶到，只好撤退。'])]) }; }
    if (e.d < 0) { if (e.win && e.took) return { w: 2, t: clean(pick(e, 'n', [[go(e), '占领了', dst, '。'], [go(e), '开进', dst, '，当地守军投降。'], [F(e.f, e.fn), '占领了', dst, '。']])) }; if (e.win) return { w: 1, t: clean([go(e), '打败了', dst, '的地方守军，但没有攻下城池。']) }; return { w: 1, t: clean([go(e), '进攻', dst, pick(e, 'nl', ['，被地方守军击退。', '，没有攻下。'])]) }; }
    const L = F(e.f, e.fn), foe = F(e.d, e.dn), site = e.site || nodes[e.dst].n + '附近', nd = e.nd * W.men, sa = e.win ? plan(e.sa) : null, sd = e.win ? null : plan(e.sd, true), dn = nd >= .095 ? M(e.nd) : '';
    const t = [go(e, M(e.na)), '进攻', dst, '，', e.cd === e.dn || (e.cdId && e.cdId === W.fac[e.d]?.a.id) ? [foe, `亲自领兵${dn ? ' ' + dn : ''}迎战`] : e.cd === '偏将' || !e.cd ? [foe, dn ? `的守军有 ${dn}` : '几乎没有守军'] : [foe, '派', P(e.cdId, e.cd), dn ? `领 ${dn}防守` : '防守'], e.help?.length ? ['，', ...list(e.help.map(i => F(i))), '派兵增援'] : '', `。双方在${site}交战，`];
    if (e.win) { t.push(sa ? [...sa, '，', few ? '以少胜多' : e.r > 3 ? '大败对手' : '击败对手'] : [L, few ? '一方以少胜多' : e.r > 3 ? '一方大获全胜' : e.r < 1 ? '一方苦战取胜' : '一方获胜']); t.push(e.took ? ['，攻占', dst, ...tail(e)] : e.siege > 1 ? ['，但', dst, `被围 ${e.siege} 年仍未攻下`] : ['，包围了', dst, '，但没有攻下']); }
    else t.push(sd ? [...sd, '，'] : '', [L, e.rout ? `一方全线溃败，损失 ${M(e.la)}，新占领的地方人心动摇` : [sd ? '一方大败' : pick(e, 'l1', ['一方进攻失败', '一方受挫']), e.la * W.men >= .095 ? `，损失 ${M(e.la)}` : '', e.truce ? '，双方停战' : '，撤军']]);
    t.push('。'); return { w: e.rout || few && e.win || big > 40 || (e.took && nodes[e.dst].leg >= 3) ? 3 : e.took || e.win || big > 5 ? 2 : 1, t: clean(t) };
  }
  return function line(e) {
    const f = e.f != null && W.fac[e.f] ? F(e.f, e.fn) : null; switch (e.k) {
      case 'battle': return battle(e);
      case 'reform': { const lord = e.by === e.fn || e.by === W.fac[e.f]?.a.n, old = !lord && W.fac[e.f]?.lords.some(z => z.n === e.by); return { w: 2, r: e.r, t: clean([f, lord ? '推行' : old ? ['沿用', { n: e.by }, '当年的做法，推行'] : ['采纳', { n: e.by }, '的建议，推行'], quo(e.r.n), e.part < 1 ? '，但权贵反对，只做成了一半。' : '。']) }; }
      case 'join': { if (e.wild) return { w: 2, t: [P(e.id, e.who), '前来投奔', f, '。'] }; const G = e.L.filter(q => q.role === '将'), C = e.L.filter(q => q.role !== '将'), row = L => L.flatMap((q, i) => i ? ['、', P(q.id, q.n)] : [P(q.id, q.n)]); return { w: 1, t: [...(G.length ? [...row(G), '开始为', f, '领兵'] : []), ...(G.length && C.length ? ['，'] : []), ...(C.length ? [...row(C), '开始辅佐', G.length ? '其处理政务' : f] : []), '。'] }; }
      case 'die': return { w: 2, t: [f, `的${ROLEW[e.role] || '大臣'}`, P(e.id, e.who), pick(e, 'd', ['去世。', '病逝。'])] };
      case 'purge': return { w: 3, t: [f, pick(e, 'pg', ['猜忌', '怀疑']), P(e.id, e.who), pick(e, 'pg2', ['功劳太大，将其处死，将领们都很寒心。', '有异心，将其下狱处死。']), ...(e.pal ? [...list(e.pal.map(q => P(q.id, q.n))), `和${e.who}交情很深，从此和君主离了心。`] : [])] };
      case 'defect': return { w: 3, t: [P(e.id, e.who), '离开', f, '，投奔', F(e.to, e.tn), '。'] };
      case 'court': { // 招募在野的人，或游说别人的部下
        const Q = P(e.id, e.who), V = e.via ? P(e.viaId, e.via) : null, G = e.to >= 0 ? F(e.to, e.tn) : null, big = e.q >= 84 ? 1 : 0; if (!G) { const by = V ? [f, '派', V, '去请', Q] : e.lord && e.tw ? [f, '亲自去请', Q] : [f, '派人去请', Q]; return e.res === '来' ? { w: 2 + big, t: clean([by, '，', Q, '答应了，从此为', f, '做事。']) } : { w: 1, t: clean([by, '出来做事，没有请动。']) }; }
        const by = V ? [f, '让', V, '去劝', G, '手下的', Q, '投过来'] : [f, '亲自写信，劝', G, '手下的', Q, '投过来']; return { 来: { w: 3, t: clean([by, '，', Q, '答应了', e.dst != null ? ['，还带来了', D(e.dst)] : '', '。']) }, 疑: { w: 2, t: clean([by, '，', Q, '没有答应；消息传开后，', G, '对', Q, '起了疑心。']) }, 留: { w: 3, t: clean([by, '，', V, '反而被说动，留在了', G, '那边。']) } }[e.res] || { w: 1, t: clean([by, '，', Q, '没有答应。']) }; }
      case 'feud': return { w: e.out ? 3 : 2, t: clean([f, '手下的', P(e.id, e.who), '和', P(e.foeId, e.foe), pick(e, 'fd', ['有旧怨，两人互相攻击', '一直不和，又吵了起来', '合不来，见面就起冲突']), e.out ? ['，', P(e.id, e.who), '一气之下离开，回到民间'] : '', '。']) };
      case 'leave': return { w: 2, t: [P(e.id, e.who), '对', f, '彻底失望，辞掉职务，回到民间。'] };
      case 'wild': return { w: e.q >= 80 ? 2 : 1, t: clean([f, '的部下', ...list(e.L.slice(0, 4).map(q => P(q.id, q.n))), e.L.length > 4 ? `等 ${e.L.length} 人` : '', '没有归顺胜利的一方，流落到民间。']) };
      case 'ally': return { w: 2, t: clean([f, '和', F(e.to, e.tn), e.vs >= 0 ? ['结盟，共同对抗', F(e.vs)] : '交好，约定互不侵犯', '。']) };
      case 'refuse': return { w: 1, t: [f, '派使者去找', F(e.to, e.tn), '结盟，没有得到回应。'] };
      case 'peace': return { w: 2, t: [f, '送重金向', F(e.to, e.tn), `求和，约定 ${e.n} 年内互不进攻。`] };
      case 'snub': return { w: 2, t: [f, '派使者向', F(e.to, e.tn), '求和，遭到拒绝。'] };
      case 'cede': return { w: 3, t: [f, '自知打不过，放弃', D(e.dst), '，全军撤退。'] };
      case 'move': return { w: 3, t: [f, '把首都从', D(e.dst), '迁到', D(e.to), '。'] };
      case 'calm': return { w: 2, t: { 赈抚: [f, '在', D(e.dst), '开仓放粮，民心逐渐安定。'], 招抚: [f, '减免', D(e.dst), e.no ? '的赋税来安抚百姓，但没有效果。' : '的赋税来安抚百姓，局势平定下来。'], 发兵弹压: [f, '派兵镇压', D(e.dst), e.no ? '的骚乱，反而激起更大的反抗。' : '的骚乱，乱事平息。'] }[e.how] };
      case 'betray': return { w: 3, t: [f, '撕毁盟约，进攻', F(e.to, e.tn), '。'] };
      case 'submit': return { w: 3, t: [f, e.n > 1 ? `带着 ${e.n} 个州归附` : '献出领地，归附', F(e.to, e.tn), '，原来的官员照旧留任。'] };
      case 'yield': return { w: e.fall && !tribe(e.fall) ? 3 : 2, t: clean([D(e.dst), e.nat ? tribe(e.nat) ? pick(e, 'yt', ['的各部归附', '的各部派使者归附']) : pick(e, 'yn', ['的守将献城，投降', '的守军没有抵抗，投降']) : pick(e, 'y', ['的百姓主动归附', '不战而降，归附']), f, ...tail(e), '。']) };
      case 'aim': return { w: 3, t: e.n ? [{ b: e.n }, '：', e.d] : [e.d] };
      case 'enter': return { w: 4, t: { 约: [f, '宣布参战。'], 袭: [F(e.by, e.bn), '突然发动袭击，', f, '被迫参战。'], 援: [f, '担心盟国支撑不住，提前宣布参战。'] }[e.how] };
      case 'declare': return { w: 4, t: [f, '向', ...e.L.flatMap((i, k) => [k ? (k === e.L.length - 1 ? '和' : '、') : '', F(i)]), '宣战。'] };
      case 'rupture': return { w: 3, t: e.how === '背' ? [f, '撕毁和', F(e.to, e.tn), '的互不侵犯条约，在边境集结军队。'] : [f, '和', F(e.to, e.tn), '的互不侵犯条约到期。'] };
      case 'restore': return { w: 4, t: [F(e.by, e.bn), '的军队进入', D(e.dst), '，', f, '光复，重新建国。'] };
      case 'freed': return { w: 3, t: [f, '的军队夺回', D(e.dst), `，${e.n}恢复独立。`] };
      case 'drawn': return { w: 4, t: [e.L.length > 1 ? e.L.slice(0, -1).join('、') + '和' + e.L.at(-1) : e.L[0], '卷入战争，站在', W.camps?.[e.c]?.n || '其中', '一边。'] };
      case 'exile': return { w: 4, t: clean([f, '本土失守，向', F(e.by, e.bn), `投降；残余力量退到海外，以`, D(e.to), '为基地继续作战', e.bide?.length ? `；${e.bide.join('、')}留在国内，没有跟随流亡政府` : '', e.free ? `，以前侵占的 ${e.free} 个州归还原主或恢复独立` : '', '。']) };
      case 'capit': return { w: 4, t: clean([f, '无力再战，向', F(e.by, e.bn), '投降', e.n > 1 ? `；本土 ${e.n} 个州全部被占领` : '', e.to >= 0 ? ['，其余领土由', F(e.to, e.tn), '等盟友代管'] : '', e.free ? `，以前侵占的 ${e.free} 个州归还原主或恢复独立` : '', '。']) };
      case 'treaty': return { w: 4, t: clean([f, '战败求和，同', F(e.by, e.bn), '等国签订和约', e.n ? ['，割让', some(e.cut)] : '', '，退出战争。']) };
      case 'quit': return { w: 4, t: e.why === '革命' ? [f, '国内爆发革命，政府更迭，新政府同各国议和，退出战争。'] : e.why === '新君' ? [f, '换了新的统治者，改变立场，同对方议和，退出战争。'] : [f, '国内厌战，宣布停战，退出战争。'] };
      case 'capital': return e.by < 0 ? { w: 3, t: [D(e.dst), '叛乱，', f, '放弃首都，迁往', D(e.to), '。'] } : { w: 3, t: [F(e.by, e.bn), '攻入', D(e.dst), '，', f, '丢掉首都，退守', D(e.to), '。'] };
      case 'fall': return { w: 4, t: e.by < 0 ? [f, '的领地全部反叛，部众溃散，就此灭亡。'] : clean([D(e.dst), '失守，', { 降: [f, '向', F(e.by, e.bn), '投降，国家灭亡。'], 奔: [f, '带少数人逃走，打算东山再起。'], 死: [f, '死在乱军之中，国家灭亡。'], 俘: [f, '被', F(e.by, e.bn), '俘虏，国家灭亡。'], 溃: [f, '的部众溃散，国家灭亡。'] }[e.how] || [f, '灭亡。']]) };
      case 'revolt': return { w: 2, t: clean([some(e.dst, 4), '的百姓不堪', f, '的统治，杀死官员，起来造反。']) };
      case 'disaster': { const go2 = f && e.f >= 0 && e.relief >= 0 ? ['，', f, e.relief > .55 ? '及时开仓救济，百姓没有逃荒。' : e.relief < .25 ? '不闻不问，到处是逃荒的人。' : '拿出粮食救济，但只够一半。'] : '。'; const away = W.total && !(f && e.dst.some(i => f.homeS?.has(i))); return e.n ? { w: away ? e.lv > 2 || e.dst.length > 7 ? 2 : 1 : e.lv > 1 ? 3 : 2, shi: 1, src: e.src, t: clean([{ b: e.n }, `：${e.d.replace(/。$/, '')}。`, f && e.f >= 0 ? ['受灾的有', some(e.dst), ...go2] : ['受灾的有', some(e.dst), '。']]) } : { w: 2, t: clean([D(e.dst[0]), e.dst.length > 1 ? '等地' : '', HIT[e.kind], ...[go2].flat()]) }; }
      case 'dearth': return { w: 2, t: clean([f, '的粮仓空了，粮食不够吃', e.clim < .9 ? '，加上这几年收成不好' : '', e.v > .12 ? '，到处是逃荒的人，军队也在缩减。' : '，民心开始动摇。']) };
      case 'split': return { w: 4, t: e.why === '起' ? [P(e.id, e.who), '占据', ...some(e.dst), '，起兵反抗', f, '。'] : e.why === '裂' ? [P(e.id, e.who), '占据', ...some(e.dst), '自立，', f, '无力控制。'] : [P(e.id, e.who), '带着', ...some(e.dst), '背叛', f, '，自立门户。'] };
      case 'succeed': { const JW = W.cfg.y != null && at(W.cfg.y, e.y) >= (/美国|北美/.test(W.people.get(e.id)?.reg || '') ? 1776 : 1900) && !/[帝王皇沙汗]|世$/.test(e.old + ' ' + e.nx) ? '接任' : '继位', son = !!e.kin, TK = { 1: '夺得君位', 2: '取而代之' }[e.by] || JW, late = e.nx === e.old + '的继任者', O = P(W.people.get(e.oid)?.id, e.old), Q = e.rel && !e.kin ? [e.rel, P(e.id, e.nx)] : P(e.id, e.nx), S = late ? [O, { 传: '下台', 弑: '身亡', 易人: '下台', 革命: '被推翻' }[e.how] || WHYF[e.how] || '去世', '，继任者上台'] : e.how === '传' || e.how === '弑' ? son ? [`${e.old}的${e.rel}接班`] : [Q, '接替', O, '掌权'] : e.how === '易人' ? [Q, '接替', O, '执政'] : e.how === '革命' ? [O, '被推翻，', Q, '上台'] : f && e.how === '阵亡' ? son ? [`${e.old}的${e.rel}${JW}`] : e.hand ? ['部下推举', Q, JW] : [Q, TK] : e.hand ? [O, WHYF[e.how] || '去世', e.hand > 1 ? '，把位子交给了' : '，部下推举', Q, e.hand > 1 ? '' : JW] : [O, WHYF[e.how] || '去世', son ? `，${e.rel}${JW}` : ['，', Q, TK]]; return { w: e.shi ? 2 : 4, t: clean([S, e.child ? `，年仅 ${Math.max(1, e.age)} 岁，由大臣辅政` : e.age && !['易人', '革命'].includes(e.how) ? `，时年 ${e.age} 岁` : '', e.q >= 78 ? '，被认为很有才干' : e.q < 34 ? '，朝野都很失望' : '', '。']) }; }
      case 'annal': { const T = e.t.map(x => typeof x === 'string' ? x : x.k === 'a' && e.d >= 0 ? F(e.d, x.n) : x.k === 'b' && e.f >= 0 ? F(e.f, x.n) : x.n); return e.how === '未' ? { w: Math.max(2, e.w), t: clean([e.why === 1 ? [F(e.d, e.dn), '没有像史上那样被', e.n, '取代。'] : [e.n, '没能像史上那样兴起，', F(e.d, e.dn), '保住了当地。']]) } : { w: e.w, t: clean([T, '。']) }; }
      case 'reign': return /空缺|无主$/.test(e.who || '') ? { w: 2, t: [f, '的', e.who, '。'] } : e.who ? { w: 2, t: /[帝王皇宗祖汗公侯伯]$|[一二三四五六七八九十]世(（|$)|单于|赞普/.test(e.who) ? [P(e.id, e.who), '在', f, '继位。'] : [P(e.id, e.who), '开始执掌', f, '。'] } : { w: 1, t: [f, '换了君主，新君主的姓名没有收录。'] };
      case 'usurp': return { w: e.shi ? 2 : 4, t: e.shi ? [P(e.id, e.who), '取代', e.old, '，自己掌权。'] : [P(e.id, e.who), '废掉', e.old, '，自己掌权。'] };
      case 'lordfall': return { w: 4, t: clean([e.who, '亲自上阵，', e.by >= 0 ? ['被', F(e.by, e.bn), '的军队杀死。'] : '战死沙场。']) };
      case 'slain': return { w: 3, t: [f, '的将领', P(e.id, e.who), '战死。'] };
      case 'captive': return { w: 3, t: clean([f, '的将领', P(e.id, e.who), '被俘', !e.come ? '，拒绝投降。' : !e.via ? ['，随后归顺', F(e.by, e.bn), '。'] : e.lord ? ['，', F(e.by, e.bn), '亲自劝降，', P(e.id, e.who), '答应归顺。'] : ['，', P(e.viaId, e.via), '出面劝降，', P(e.id, e.who), '归顺', F(e.by, e.bn), '。']]) };
      case 'return': return { w: 4, t: [f, '召集旧部，在', D(e.dst), '东山再起。'] };
      case 'adult': return { w: 1, t: [e.who, '成年，开始亲自执政。'] };
      case 'shi': return { w: e.lv || 3, shi: 1, src: e.src, t: clean([{ b: e.n }, '：', e.t, e.t.endsWith('。') ? '' : '。']) };
      case 'unshi': return { w: 1, t: [{ b: e.n }, `：史书记载的这件事这次没有发生，因为${e.why}。`] };
      case 'fate': return { w: 4, god: 1, t: fateLine(e, f) };
      case 'end': return { w: 5, t: clean(e.how === '议和' ? [`各国都已精疲力尽，坐下来签订和约。${e.camp != null ? `${W.camps?.[e.camp]?.n || ''}一方占了上风` : '双方打成平手'}。`] : e.camp != null ? [`${W.camps?.[e.camp]?.n || ''}${e.how === '统一' ? '赢得战争，战争结束' : '胜局已定'}。`] : W.total ? ['打到现在，仍然没有分出胜负。'] : e.how === '统一' ? [F(e.win), e.kept ? '一直保持着统一。' : '完成了统一。'] : e.how === '皆亡' ? ['各方全部灭亡，没有赢家。'] : [e.froz ? `最近 ${e.froz} 年，各方的疆域几乎没有变化，天下长期分裂` : '期限已到，没有一方完成统一', e.top >= 0 ? ['；', F(e.top), '实力最强'] : '', '。']) };
    } return { w: 0, t: [''] };
  };
  function fateLine(e, f) { const to = e.to != null ? F(e.to) : null; return { 祥瑞: [f, '境内风调雨顺，人心大振。'], 大疫: [f, '境内爆发大瘟疫，军队大量减员。'], 旱蝗: [f, '境内接连发生旱灾和蝗灾，粮仓见底。'], 增兵: [f, '突然多出几万精兵。'], 赐金: [f, '挖到一大批藏金，国库充实。'], 暴毙: [e.who || f, '毫无征兆地突然去世，各方震惊。'], 赐贤: [e.who || '一位能人', '前来投奔', f, '。'], 结盟: [f, '和', to, '结盟。'], 反目: [f, '和', to, '突然反目，随时可能开战。'], 民变: [e.dst != null ? D(e.dst) : '', '发生民变，官员全被赶走。'] }[e.kind] || [e.kind]; }
}

const MERIT = { 兵力: ['经常以优势兵力作战', '善于集中兵力'], 将略: ['将领出色', '指挥能力胜过对手'], 精锐: ['士兵训练有素', '军队素质高'], 地利: ['善于利用地形', '占据了有利地形'], 特长: ['用人得当', '将领的专长正好用得上'], 计谋: ['计谋高明', '多次用计取胜'], 天时: ['运气不错', '几次得到运气帮忙'] };
const lord0 = f => f.nation || f.lords[0].n;
/** 总评：由战史推得胜负之由 */
/** 没有统一时，按剩下几方有分量的势力来称呼这个局面 */
export const standoff = W => { const n = W.fac.filter(f => f.alive && (f.basis || 0) > .06).length; return n === 2 ? '两国对峙，没有统一' : n === 3 ? '三国鼎立，没有统一' : n > 3 ? '群雄割据，没有统一' : '没有统一'; };
/** 世界大战里一国为何战败：看要同时对付几国、两边兵力差多少、国内还愿不愿意打 */
function whyLost(W, f, foeName, quit) {
  const r = [], foe = g => g.camp != null && g.camp !== f.camp, hit = new Map(), end = Math.min(W.hist.length, Math.max(1, f.end?.t ?? W.over.t)) - 1, army = ok => W.fac.filter(ok).reduce((s, g) => s + (W.hist[end]?.[g.i]?.[1] || 0), 0);
  for (const e of W.log) { if (e.k !== 'battle') continue; const o = e.f === f.i ? e.d : e.d === f.i ? e.f : -1; if (o >= 0 && foe(W.fac[o])) hit.set(o, (hit.get(o) || 0) + e.na + e.nd); }
  const all = [...hit.values()].reduce((a, b) => a + b, 0), L = [...hit].filter(x => x[1] > all * .12).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([i]) => W.fac[i].nation || lord0(W.fac[i]));
  if (L.length > 1) r.push(`要同时对付${L.slice(0, -1).join('、')}和${L.at(-1)}，兵力分散`);
  const x = army(foe) / Math.max(1, army(g => g.camp === f.camp)); if (x > 1.4) r.push(`到最后，${foeName}的总兵力是己方阵营的 ${x > 9 ? '9 倍以上' : `${x.toFixed(1).replace('.0', '')} 倍`}`);
  if (r.length < 2 && !quit && f.will != null && f.will < 40) r.push('国内厌战，难以继续打下去');
  return r.length || quit ? r : ['长期消耗之后，兵力和国力都撑不住了'];
}
export function verdict(W, people, y0) {
  const o = W.over, S = [], win = o.win >= 0 && o.how === '统一' ? W.fac[o.win] : null, top = win || (o.top >= 0 ? W.fac[o.top] : null), bat = W.log.filter(e => e.k === 'battle' && e.d >= 0), when = t => y0 != null ? yr(at(y0, t)) : `第 ${t} 年`, keys = [], side = i => W.camps && W.fac[i]?.camp === o.camp, my = i => o.camp != null ? side(i) : i === top?.i;
  if (W.total) { const war = `从${when(1)}打到${when(o.t)}，`, nm = o.camp != null ? W.camps[o.camp]?.n || '' : ''; S.push([o.how === '议和' ? nm ? `${war}各国签订和约，${nm}一方占了上风。` : `${war}各国签订和约，双方打成平手。` : nm ? win ? `${war}${nm}赢得了战争。` : `${war}${nm}已经胜券在握。` : `${war}双方仍然没有分出胜负。`]); if (o.how === '议和' && o.keep) { const nn = c => W.camps[c].n, li = c => o.on[c].map(i => W.fac[i].nation || W.fac[i].a.n), say1 = c => { const L = li(c); return L.length > 3 ? `${nn(c)}还有${L.slice(0, 3).join('、')}等 ${L.length} 国在作战` : L.length ? `${nn(c)}只剩${L.join('、')}还在作战` : `${nn(c)}已经没有国家在作战`; }, rate = c => { const v = o.keep[c]; return Math.abs(v - 1) < .03 ? `${nn(c)}控制的人口和开战时差不多` : `${nn(c)}控制的人口${v > 1 ? '增加到' : '只有'}开战时的 ${Math.round(v * 100)}%`; }, w = o.camp ?? 0; S.push([o.far ? `停战时，${say1(w)}，${say1(1 - w)}，双方力量相差悬殊。` : `停战时，${rate(w)}，${rate(1 - w)}${o.camp == null ? '，谁也没有占到明显的便宜' : ''}。`]); } } else if (o.camp != null) S.push([`${W.camps[o.camp]?.n || ''}用 ${o.t} 年赢得了战争${win ? '' : '的主动权'}。`]);
  if (top) {
    const root = lord0(top), mine = bat.filter(e => my(e.f) || my(e.d)), won = mine.filter(e => my(e.f) === e.win), sum = {}; for (const e of won) for (const k in e.fx) sum[k] = (sum[k] || 0) + (my(e.f) ? 1 : -1) * e.fx[k]; const best = Object.entries(sum).filter(([k]) => k !== '天时').sort((a, b) => b[1] - a[1]).slice(0, 2).filter(x => x[1] > 0);
    const gens = {}; for (const e of won) { const n = my(e.f) ? e.ca : e.cd, id = my(e.f) ? e.caId : e.cdId; if (n && id && n !== top.a.n) (gens[id] ||= { n, c: 0, f: my(e.f) ? e.f : e.d }).c += W.total ? e.na + e.nd : 1; } const seen = new Set(), star = Object.entries(gens).sort((a, b) => b[1].c - a[1].c).filter(([, g]) => !W.total || !seen.has(g.f) && seen.add(g.f)).slice(0, W.total ? 3 : 2);
    if (o.camp == null && !W.total) S.push([o.kept ? `${o.t} 年过去，${top.nation || top.a.n}一直保持着统一。` : win ? top.lords.length > 1 ? `${root}打下基础，传到第 ${top.lords.length} 代${top.a.n}，用 ${o.t} 年完成了统一。` : `${root}用 ${o.t} 年完成了统一。` : `${o.t} 年过去，没有一方完成统一。${o.froz ? `最近 ${o.froz} 年，各方的疆域几乎没有变化，形成了${standoff(W).replace('，没有统一', '')}的局面。` : ''}${W.fac.some(f => f.alive && f !== top) ? `${top.nation || top.a.n}占有 ${top.land.size} 个州，实力最强。` : `${top.nation || top.a.n}打败了所有对手，但只占有 ${top.land.size} 个州，其余地方没有归附。`}`]);
    if (mine.length) S.push([o.camp != null ? `双方一共打了 ${mine.length} 场大仗，${W.camps[o.camp]?.n || '胜方'}赢了 ${won.length} 场` : W.total ? `${top.nation || top.a.n}一共打了 ${mine.length} 场大仗，赢了 ${won.length} 场` : `前后一共打了 ${mine.length} 场大仗，赢了 ${won.length} 场`, best.length ? `，${best.map(([k], i) => MERIT[k][i % 2]).join('，')}` : '', star.length ? ['；', ...star.flatMap(([id, g], i) => [!i ? '' : i === star.length - 1 ? '和' : '、', W.total && W.fac[g.f]?.nation ? `${W.fac[g.f].nation}的` : '', { p: id, n: g.n }]), '功劳最大'] : '', '。'].flat());
    const ref = W.log.filter(e => e.k === 'reform' && e.f === top.i); if (ref.length > 1 && o.camp == null && !W.total) S.push([`还推行了${quo(ref[0].r.n)}${quo(ref[1].r.n)}${ref.length > 2 ? `等 ${ref.length} 项改革` : '两项改革'}，打牢了根基。`]); for (const [k, v] of best) keys.push([k, v]);
  }
  // 各方为何失败
  const loss = W.fac.filter(f => (!f.alive || (W.total && f.out)) && f.i !== top?.i && f.from == null && !(o.camp != null && side(f.i))).map(f => { const L = W.log.filter(e => e.f === f.i || e.d === f.i || e.to === f.i), rout = L.find(e => e.k === 'battle' && e.f === f.i && e.rout && e.la > .3 * (W.hist[e.y - 1]?.[f.i]?.[1] || 1e9)), cap = L.find(e => e.k === 'capital' && e.f === f.i), spl = L.find(e => e.k === 'split' && e.f === f.i), suc = L.find(e => e.k === 'succeed' && e.f === f.i && !['易人', '革命'].includes(e.how) && (e.child || e.q < 40)), pg = L.find(e => e.k === 'purge' && e.f === f.i), quit = L.find(e => e.k === 'quit' && e.f === f.i), peak = Math.max(...W.hist.map(h => h[f.i]?.[0] || 0)); return { f, rout, cap, spl, suc, pg, quit, peak }; }).sort((a, b) => b.peak - a.peak).slice(0, 2);
  for (const [xi, x] of loss.entries()) { const n = lord0(x.f), r = []; if (x.quit) r.push(`${when(x.quit.y)}${{ 革命: '国内爆发革命', 新君: '新的统治者改变立场', 和约: '签订和约' }[x.quit.why] || '国内厌战'}，退出战争`); if (x.rout) r.push(`${when(x.rout.y)}在${x.rout.site || W.graph.nodes[x.rout.dst].n}大败，精锐损失殆尽`); if (x.pg) r.push(`自己处死了${x.pg.who}，失去得力助手`); if (x.suc) r.push(`${x.suc.old === lord0(x.f) ? '自己' : x.suc.old}死后，继位者${x.suc.child ? '年幼' : '能力不足'}`); if (x.spl) r.push(`${x.spl.who}带走部分领土自立`); if (!r.length && x.cap) r.push(`${when(x.cap.y)}丢掉首都，${xi ? '从此越来越弱' : '从此一蹶不振'}`); if (W.total && r.length < 2 && !['新君', '和约'].includes(x.quit?.why)) r.push(...whyLost(W, x.f, o.camp != null ? W.camps?.[o.camp]?.n || '对方' : '对方', !!x.quit)); if (!r.length) r.push(x.f.a.jin > 70 ? (xi ? '连续作战，耗尽了国力' : '过于好战，国力撑不住') : (xi ? '没有作为，坐等失败' : '一味防守，错过了扩张的时机')); S.push([`${n}失败的原因是${r.slice(0, 2).join('；')}。`]); }
  // 转折：强者份额一年之变最大者
  let turn = null; if (top) { const v = h => o.camp != null ? h.reduce((s, x, i) => s + (side(i) ? x?.[0] || 0 : 0), 0) : h[top.i]?.[0] || 0; for (let t = 1; t < W.hist.length; t++) { const g = (v(W.hist[t]) - v(W.hist[t - 1])) / W.corePop; if (!turn || g > turn.g) turn = { t, g }; } } if (turn && turn.g > .05) { const e = W.log.filter(z => z.y === turn.t && (((z.k === 'fall' || z.k === 'capit') && my(z.by)) || (z.k === 'submit' && my(z.to)) || (z.k === 'battle' && my(z.f) && z.took))).sort((a, b) => (b.k !== 'battle') - (a.k !== 'battle') || (b.nd || 0) - (a.nd || 0))[0]; if (e) S.push([`转折点是${when(turn.t)}${e.k === 'battle' ? `的${e.site || W.graph.nodes[e.dst].n}之战` : `${e.fn}${{ submit: '归附', capit: '投降' }[e.k] || '灭亡'}`}。`]); }
  return { lines: S, keys, turn };
}

/** 统一之后的结语：传了几代，为何分裂 */
export function epilogue(W, i, t0, y0) {
  const F = W.fac[i], o = W.over, when = t => y0 != null ? yr(at(y0, t)) : `第 ${t} 年`, L = W.log.filter(e => e.y > t0 && e.f === i), near = L.filter(e => e.y > o.t - 25), first = F.lords[0].n, last = F.lords.at(-1).n, S = [[`${first}建立的统一政权维持了 ${o.t - t0} 年，经历 ${F.lords.filter((l, k) => (F.lords[k + 1]?.from ?? 1e9) > t0).length} 位君主。`]];
  const usu = L.filter(e => e.k === 'usurp').slice(0, 2), kid = near.filter(e => e.k === 'succeed' && (e.child || e.q < 40)).at(-1), spl = [...new Set(near.filter(e => e.k === 'split').map(e => e.who))].slice(0, 3), rev = near.filter(e => e.k === 'revolt').length; if (usu.length) S.push([`${usu.map(e => `${when(e.y)}，${e.who}取代了${e.old}`).join('；')}，政权早已易主。`]);
  if (!F.alive) S.push([`${when(F.end?.t ?? o.t)}，这个国家灭亡${o.top >= 0 && o.top !== i ? `，被${W.fac[o.top].a.n}取代` : ''}。`]); else if (o.split) { const r = []; if (kid) r.push(`${kid.nx}${kid.child ? '年幼继位' : '能力平庸'}`); if (spl.length) r.push(`${spl.join('、')}占地自立`); if (rev) r.push(rev > 3 ? '各地民变不断，接连脱离控制' : '地方叛乱无力平定'); S.push([`到${last}在位时，${(r.length ? r : ['强敌再起，领土不断缩小']).join('，')}，国家再次分裂。`]); } else S.push([`到${when(o.t)}，国家仍由${last}统治，没有分裂。`]);
  return S;
}
