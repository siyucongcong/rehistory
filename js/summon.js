// 可选：请 Claude 写评论、查资料创建人物。页面没有这项能力时，相关按钮不出现，其余一切照常。
import { ABI, PER, FX } from './actor.js';
import { db, add } from './data.js';
import { $, esc, sheet, toast, icon, copy } from './ui.js';
import { strip, ys, yr, cn } from './text.js';

let S = null, web = false;
export async function ready() { try { S = (await window.claude?.use?.('sample')) || null; if (S) try { web = !!(await S.limits?.())?.webSearch; } catch { web = false; } } catch { S = null; } return !!S; }
const why = e => e?.code === 'rate_limited' ? '请求太多了，请过一会儿再试。' : e?.code === 'not_granted' ? '你还没有允许这个页面使用 Claude，所以没法写。' : '这次没有成功，请再试一次。';

const RULE = '你是一位严谨的历史作者。只根据给出的大事记来分析，不要编造大事记里没有的战役、人物或年份；和真实历史对比时，只说确凿的事。用现代白话写，句子完整、主语清楚，不用文言词，不堆四字格，不喊口号。不用标题、列表、星号等标记，分三四段，一共四百到六百字。数字用阿拉伯数字。';
export async function essay(c) {
  const d = sheet(`<h2>Claude 的评论</h2><p class="mut">Claude 根据这一局的大事记写成，只供参考，不是史书上的内容。</p><div class="essay" aria-live="polite"><p class="mut">正在阅读大事记…</p></div><div class="acts"><button data-cp hidden>复制</button></div>`, { label: 'Claude 的评论' }), box = $('.essay', d), ac = new AbortController(); d.addEventListener('close', () => ac.abort());
  let data; if (c.reign) { const { sc, who, lines, stat } = c.reign, a = db.map.get(sc.who), b = db.map.get(who); data = `【问题】${sc.q}\n【当时的局面】${sc.n}（${yr(sc.y)}）：${sc.brief}\n【历史上的君主】${brief(a)}\n【换成】${brief(b)}\n${stat ? `【200 局统计】${stat.join('。')}\n` : ''}【这一局的结局】${c.headline.join('')}\n【这一局的大事记】\n${lines.filter(l => l.x.w > 2 && l.x.t.length).map(l => `${yr(l.e.y)}：${strip(l.x.t)}`).join('\n').slice(0, 7500)}\n\n请分析：换人以后，国家的走向为什么变了，或者为什么没有变；这个人的长处和短处在哪几件大事上表现得最明显；最后一段指出这次推演最不能当真的地方。`; } else {
    const W = c.W; data = `【剧本】${c.title}${c.war ? `（${yr(c.war.y)}）` : ''}\n${c.swaps?.length ? `【换位】${c.swaps.map(x => x.join('和') + '互换了位置').join('；')}\n` : ''}【各方君主】${W.fac.filter(f => f.from == null).map(f => { const p = db.map.get(f.lords[0].id); return p ? brief(p) : f.lords[0].n; }).join('；')}\n${c.war ? `【真实历史】${c.war.hist}\n` : ''}【大事记】\n${c.years.map(y => { const L = y.L.filter(x => x.w > 2); return L.length ? `${y.h}：${L.map(x => strip(x.t)).join('')}` : ''; }).filter(Boolean).join('\n').slice(0, 7500)}\n【结局】${c.v.lines.map(strip).join('')}\n\n请分析：胜负的原因，用人、治理、地形、运气各起了多大作用；${c.war ? '和真实历史相比，哪里一样、哪里不一样，为什么；' : '各位君主的能力和性格，怎样体现在他们做的事情上；'}最后一段指出这次推演最不能当真的地方。`; }
  const put = text => { box.innerHTML = String(text || '').split(/\n+/).filter(Boolean).map(p => `<p>${esc(p)}</p>`).join(''); };
  try { const r = await S(`${RULE}${window.I18N?.on ? '这次请用简单自然的英文写，人名和地名用通行的英文名，二百五十到四百个英文词。' : ''}\n\n${data}`, { signal: ac.signal, modelTier: 'default', onText: ({ text }) => put(text) }); if (r?.text) put(r.text); const b = $('[data-cp]', d); b.hidden = false; b.onclick = async () => { if (await copy(r.text)) toast('评论已复制'); else toast('没能自动复制，请选中文字手动复制'); }; } catch (e) { if (!ac.signal.aborted) box.insertAdjacentHTML('beforeend', `<p class="warn">${why(e)}</p>`); }
}
const brief = p => `${p.n}（${p.st}，${ABI.map((k, i) => k + p.abi[i]).join('、')}；${(p.tr || []).join('、')}）`;

const TR = ['用兵如神', '以少击众', '身先士卒', '善守', '善攻坚', '骑战', '水战', '长驱远征', '治军严整', '轻敌冒进', '拙于用兵', '深谋远虑', '奇谋百出', '纵横捭阖', '优柔寡断', '刚愎自用', '隐忍待时', '勤政', '怠政', '休养生息', '理财', '重农', '重商', '兴文教', '法度严明', '严刑峻法', '宽仁爱民', '横征暴敛', '好大喜功', '穷奢极欲', '变法图强', '守成', '制度奠基', '知人善任', '从谏如流', '猜忌功臣', '宠信奸佞', '深得人心', '忠贞', '背信弃义', '权臣'], RT = ['土地', '赋税', '军制', '官制', '法律', '集权', '商贸', '文教', '宗教', '民族', '工程', '科技', '外交', '民生'], END = ['病', '老', '战', '弑', '刑', '自尽', '废', '俘', '不详'];
/** 没有收录的人：请 Claude 查资料创建，返回加入的人物；明确标注没有逐条核对过 */
export async function summon(q, btn) {
  const old = btn?.textContent; if (btn) { btn.disabled = true; btn.textContent = `正在查${q}的资料…`; } const regs = [...new Set(db.list.map(p => p.reg))];
  const ask = `请为一款历史沙盘推演游戏整理人物“${q}”的资料。必须是真实存在、已经去世、生平有史料可查的历史人物（不收在世的人、先知穆罕默德和小说虚构人物）。所有文字都用现代白话写。如果查不到这个人、还在世或者不符合要求，只返回 {"found":false,"why":"一句话说明"}。
否则返回 JSON：{"found":true,"n":"中文通用名","a":"别号或原文名，22字内","y":[生年,卒年],"r":[掌权或活跃起年,止年],"reg":"地区","st":"所属政权，6字内","role":"君|将|谋|臣","abi":[武力,统率,智谋,内政,魅力,识人,革新,仁德],"per":[进取,坚韧,猜忌,奢靡],"tr":["特质"],"end":"卒因","bio":"48字内小传","why":"90字内评分依据","ev":[{"q":"用你自己的话概述史家对此人的评价，60字内","s":"《书名》或作者书名","u":"可核对的网址，没有则空串"}],"ref":[{"n":"改革名","y":年份,"t":"类型","fx":{"农":2},"c":阻力1到10,"d":"48字内史实","s":"出处"}]}
公元前年份写负整数。reg 只能取：${regs.join('、')}。tr 取2至5项，只能取：${TR.join('、')}。end 只能取：${END.join('、')}。ref 至多4项，t 只能取：${RT.join('、')}；fx 的键只能取：${Object.keys(FX).join('、')}，值为负十到正十。ev 写1至3条，尽量一褒一贬。
评分标尺：多数留名者单项在45至85之间，90以上只给史上公认顶尖者，有短处要如实给低分。锚点：统率 成吉思汗99 李世民96 曹操92 刘邦78 袁绍66 刘禅12；内政 管仲98 诸葛亮96 李世民94 曹操90 刘邦78 崇祯42 项羽26；魅力 刘备95 刘邦92 曹操87 袁绍78 崇祯38；识人 刘邦98 曹操94 朱元璋78 袁绍32 崇祯20；仁德 汉文帝96 刘备88 朱元璋42 秦始皇24 董卓2。`;
  try { const r = await S.json(ask, { modelTier: 'default', ...(web ? { webSearch: true } : {}) }); if (!r || r.found === false || !r.n) { toast(String(r?.why || '没有查到这个人').slice(0, 60)); return null; }
    const I = (v, a, b, d) => Number.isFinite(+v) ? Math.max(a, Math.min(b, Math.round(+v))) : d, T = (s, n) => String(s ?? '').slice(0, n), y0 = I(r.y?.[0], -4000, 1990, 1000), y1 = I(r.y?.[1], y0 + 12, y0 + 110, y0 + 60); if (y1 >= new Date().getFullYear()) { toast('只收录已经去世的人物'); return null; }
    const ref = (Array.isArray(r.ref) ? r.ref : []).slice(0, 4).filter(x => x?.n && RT.includes(x.t)).map(x => ({ n: T(x.n, 16), y: I(x.y, y0, y1 + 1, y1), t: x.t, c: I(x.c, 1, 10, 5), fx: Object.fromEntries(Object.entries(x.fx || {}).filter(([k]) => FX[k]).map(([k, v]) => [k, I(v, -10, 10, 0)])), d: T(x.d, 60), s: T(x.s, 40) })), role = ['君', '将', '谋', '臣'].includes(r.role) ? r.role : '君';
    const r0 = I(r.r?.[0], y0, y1, Math.min(y1, y0 + 28)); const p = add({ id: 'ai_' + Date.now().toString(36), n: T(r.n, 10), a: T(r.a, 22), y: [y0, y1], r: [r0, I(r.r?.[1], r0, y1, y1)], reg: regs.includes(r.reg) ? r.reg : '中国', st: T(r.st, 8) || '不详', role, abi: ABI.map((_, i) => I(r.abi?.[i], 1, 100, 55)), per: PER.map((_, i) => I(r.per?.[i], 0, 100, 50)), tr: (Array.isArray(r.tr) ? r.tr : []).filter(t => TR.includes(t)).slice(0, 5), end: END.includes(r.end) ? r.end : '不详', ai: 1, ref: ref.map(({ d, s, ...x }) => x), lore: { bio: T(r.bio, 80), why: T(r.why, 140), ev: (Array.isArray(r.ev) ? r.ev : []).slice(0, 3).filter(e => e?.q).map(e => ({ k: '述', q: T(e.q, 120), s: T(e.s, 50), ...(/^https:\/\//.test(e.u || '') ? { u: T(e.u, 300) } : {}) })), d: ref.map(x => [x.d, x.s]) } }); toast(`已创建${p.n}（${ys(p.y[0])}–${ys(p.y[1])}）`); return p;
  } catch (e) { toast(why(e)); return null; } finally { if (btn?.isConnected) { btn.disabled = false; btn.textContent = old; } }
}
void icon; void cn;
