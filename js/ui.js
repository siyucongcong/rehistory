// 公用零件：转义、印章、片段渲染、对话框、提示、雷达图
import { ABI, PER } from './actor.js'; import { ava, hasAva, dot } from './ava.js';

export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const calm = matchMedia('(prefers-reduced-motion: reduce)');
const mem = {}; /** 存于本机；存不得时至少留在本页，页面更新时经 hot 交接 */
export const store = { all: () => ({ ...mem }), get(k, d) { try { const v = localStorage.getItem('qssp.' + k); if (v != null) return mem[k] = JSON.parse(v); } catch { /* 读不得则看本页 */ } return mem[k] ?? d; }, set(k, v) { mem[k] = v; try { localStorage.setItem('qssp.' + k, JSON.stringify(v)); } catch { /* 存不下便罢 */ } } };

/** 按住面板里的东西时，先不重画这块面板，松开后再画：免得拖到一半的滑块、正要点的按钮被换掉 */
let press = null, hit = null; /* hit：最近点的是哪里，用来分辨面板是从外面还是从面板里点开的 */ const owed = new Map(), settle = () => { press = null; const L = [...owed.values()]; owed.clear(); for (const f of L) f(); };
globalThis.addEventListener?.('pointerdown', e => { press = hit = e.target; }, true); globalThis.addEventListener?.('click', e => { press = null; hit = e.target; }, true);
for (const k of ['pointerup', 'pointercancel']) globalThis.addEventListener?.(k, e => setTimeout(settle, e.pointerType === 'mouse' ? 0 : 90), true);
export const held = (el, f) => !!press && el.contains(press) && !!owed.set(f, f);

// 势力色：依次取用，前几色彼此最易分辨（含红绿色弱）
export const COLORS = ['#c23a2b', '#e6ad2f', '#4a9fd8', '#7a1f3d', '#3fae8c', '#7d57c2', '#f2b98f', '#56606e', '#8f9a1e', '#c0489a', '#93d5e6', '#43244f', '#ef93ab', '#1f6b4a', '#9ed36b', '#978672', '#b79be0', '#6b4416'];
const lum = h => { const v = [1, 3, 5].map(i => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
export const inkOn = h => lum(h) > .34 ? '#1a1f36' : '#fff';
export const ROLE = { 君: '#b8322a', 将: '#2d6fb3', 谋: '#6c4aa8', 臣: '#23785a' }, ROLEN = { 君: '君主', 将: '将领', 谋: '谋士', 臣: '大臣' };

/** 国号取一字为印：中土取末字（西汉→汉），外邦取首字（罗马→罗） */
const FIX = Object.fromEntries(`国民政府民 契丹（辽）辽 太平天国太 太平太 大不列颠（汉诺威王朝）英 不列颠英 大不列颠英 沙皇俄国俄 大韩帝国韩 美利坚联盟国盟 大日本帝国日 阿契美尼德波斯波 中共·中华人民共和国共 中共·解放军共 曹魏·司马氏执政晋 德川氏德 普鲁士·德意志帝国德 意大利意 安息安
沛公沛 九江九 更始更 赤眉赤 成家成 西州陇 河西河 五原五 渔阳渔 琅琊琅 定杨定 定杨（马邑）定 梁萧梁 南海南 契丹契 浙东浙 福建闽 河南豫 关中关 岭南岭 云南滇 关宁关 大西西 国民革命军革 滇军滇 五省联军孙 西北军西 晋绥晋 川军川 新疆新 直鲁鲁 高句丽高 建州建
代·赵代 陇右陇 黄巾黄 东汉·幽州牧幽 东汉·益州牧益 东汉·徐州牧徐 东汉·汉中张鲁张 东汉·宛城张绣宛 东汉·凉州韩遂凉 曹魏·正始辅政曹 西晋·赵王赵 西晋·东海王东 东晋·荆州荆 岭南俚部俚 幽州幽 东突厥突 归义军归 卢龙（幽州）卢 汉东汉 党项（夏州）夏
元·福建闽 元·河南豫 元·关中关 元·岭南岭 元·云南滇 明·宁藩宁 北元·鞑靼鞑 闯军闯 中华民国·广州政府民 北洋政府·洪宪洪 东北军奉 北洋·直鲁联军鲁 国民军·西北军西 晋系·山西晋 粤军粤 滇系滇 新疆省新 湖北军政府·北洋政府鄂 西山朝西 渤海渤 后百济百 百济百 新罗新 后高句丽·泰封泰 朝鲜朝
帖木儿系·莫卧儿帝国莫 英属印度·国大党印 法西斯意大利意 纳粹德国德 自由法国／第五共和国法 东法兰克·神圣罗马神 撒丁·意大利王国意 大陆军美 哈里发国哈 瓦岗·魏魏 江淮军·吴吴 高丽高 起义奴隶军斯 大友氏大 更始汉更 陈汉陈 吴周周 大周·吴吴`.split(/\s+/).map(x => [x.slice(0, -1), x.slice(-1)]));
export function sealChar(st, reg, n) {
  if (FIX[st]) return FIX[st]; if (st?.[0] === '《') return n[0]; /* 小说人物没有国号，用姓名的头一个字 */ const segs = (st || '').replace(/（.*?）/g, '').split(/[·／/、]/).filter(Boolean), last = segs[segs.length - 1] || ''; if (!last) return n[0];
  if (['中国', '越南', '朝鲜半岛'].includes(reg)) { if (last.length > 1 && (n.startsWith(last[0]) && /[^国朝魏汉唐宋]$/.test(last) || /氏|江东/.test(last))) return last[0]; const c = last.replace(/(国|朝|系|省|王国)$/, ''); return (c || last).slice(-1); }
  return (segs[0] || last).replace(/^(大|后|联合)(?=.{2})/, '').replace(/^王国/, '英')[0] || n[0];
}
export const seal = (ch, color, cls = '') => `<i class="seal ${cls}" style="background:${color};color:${inkOn(color)}">${esc(ch)}</i>`;
/** 某人的头像；没有画像就写姓氏 */
export const pseal = (p, cls = '') => hasAva(p.id) ? ava(p.id, ROLE[p.role] || '#555', cls) : seal(p.n[0], ROLE[p.role] || '#555', cls);
/** 一方势力：当家人的头像，角上一枚国号小印；没有画像就只有印 */
export const fseal = (id, ch, color, cls = '') => hasAva(id) ? ava(id, color, cls, seal(ch, color, 'bd')) : seal(ch, color, cls);
/** 人名标签前的小头像 */
export const pdot = p => dot(p.id, ROLE[p.role] || '#555');

/** 编年片段 → HTML；ctx.color(f) 给势力上色 */
export const rich = (parts, ctx = {}) => (typeof parts === 'string' ? [parts] : parts).map(x => typeof x === 'string' ? esc(x) : x.note ? `<small class="zhu">${x.fic ? '原著里' : '史书记载'}：${esc(x.note)}</small>` : x.f != null ? `<button class="rf" data-f="${x.f}"${ctx.color ? ` style="--c:${ctx.color(x.f)}"` : ''}>${esc(x.n)}</button>` : x.d != null ? `<button class="rd" data-d="${x.d}">${esc(x.n)}</button>` : x.p ? `<button class="rp" data-p="${esc(x.p)}">${esc(x.n)}</button>` : x.b ? `<b>${esc(x.b)}</b>` : esc(x.n || '')).join('').replace(/(<button [^>]*>[^<]*<\/button>)([，。；：、！？）”》]+)/g, '<span class="nb">$1$2</span>');

export const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${{
  play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>', pause: '<path d="M6.5 5h4v14h-4zM13.5 5h4v14h-4z" fill="currentColor"/>', step: '<path d="M5 5v14l9-7zM16 5h3v14h-3z" fill="currentColor"/>', back: '<path d="M12 5a7 7 0 1 1-6.6 9.3M4 5v6h6"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', unlock: '<path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 6.7-1.4"/>', lock: '<path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3"/>', plus: '<path d="M12 5v14M5 12h14"/>', swap: '<path d="M4 8h14l-4-4M20 16H6l4 4"/>', dice: '<path d="M4.5 4.5h15v15h-15z"/><circle cx="9" cy="9" r="1.3" fill="currentColor"/><circle cx="15" cy="15" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/>', ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', find: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>', more: '<path d="M6 9l6 6 6-6"/>', fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', link: '<path d="M9 5H5v14h14v-4M13 4h7v7M20 4l-9 9"/>', book: '<path d="M5 4h9a4 4 0 0 1 4 4v12H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h10"/>', pen: '<path d="M4 20l1-4L16 5l3 3L8 19z"/>', bin: '<path d="M4.5 7h15M9 7V4.5h6V7M6.5 7l1 12.5h9l1-12.5M10 10.5v5.5M14 10.5v5.5"/>', who: '<circle cx="8.5" cy="7.5" r="3.4"/><path d="M2.5 19.5a6 6 0 0 1 8.6-5.4M13.5 14.5h7l-2.3-2.3M20.5 18.5h-7l2.3 2.3"/>', undo: '<path d="M8 5L4 9l4 4M4 9h10a5.5 5.5 0 0 1 0 11h-4"/>', left: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="M9 5l7 7-7 7"/>', list: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>', flag: '<path d="M6 21V4M6 5h12l-3 4 3 4H6"/>', chart: '<path d="M4 20h16M7 16v-5M12 16V6M17 16v-8"/>'
}[n]}</svg>`;

let tt; export function toast(s) { let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); } t.textContent = s; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2600); }
const hosts = new Set(), stack = [], host = () => { for (const f of hosts) { const h = f(); if (h) return h; } return null; };
/** 宿主：返回可容展开层之元素；不返回则用对话框 */
export const setHost = f => { hosts.add(f); };
/** 地图铺在左右两张卡片之下：两边各被盖去多少，取自样式里的 --L、--R */
export const gutters = el => { const s = getComputedStyle(el); return [parseFloat(s.getPropertyValue('--L')) || 0, parseFloat(s.getPropertyValue('--R')) || 0]; };
/** 地图上被盖住的地方（左右卡片、标题、按钮、时间轴），地名和名签须避开 */
export const veiled = (el, map) => { const b = map.getBoundingClientRect(), out = []; for (const e of el.querySelectorAll('.side, .book, .cap, .zoom, .modes, .dock, .pop, .cred, .tray, .imd.on')) { if (!e.offsetParent) continue; const r = e.getBoundingClientRect(), q = [r.left - b.left - 5, r.top - b.top - 5, r.right - b.left + 5, r.bottom - b.top + 5]; if (r.width > 4 && r.height > 4 && q[0] < b.width && q[2] > 0 && q[1] < b.height && q[3] > 0) out.push(q); } return out; };
/** 展开层所占之宽，供沙盘让位 */
export const sheetWidth = () => { const d = topSheet(); return d && d.tagName !== 'DIALOG' ? d.offsetWidth : 0; };
export const topSheet = () => stack[stack.length - 1] || null;
const end = d => { if (d.open) HTMLDialogElement.prototype.close.call(d); d.remove(); d.dispatchEvent(new Event('close')); d._out = 1; };
const hide = d => { d._sc = [d, ...$$('.plist', d)].map(e => [e, e.scrollTop]); d.classList.add('off', 'swap'); }, reveal = d => { if (!d.classList.contains('off')) return; d.classList.remove('off'); for (const [e, y] of d._sc || []) e.scrollTop = y; d.dispatchEvent(new Event('show')); };
/** 关掉 d，连同从它里面点开的各层；底下还有的，就露出上一层 */
function leave(d) {
  const k = d ? stack.indexOf(d) : -1; if (k < 0) return; const gone = stack.splice(k).reverse(), back = gone.some(x => x.contains(document.activeElement)), t = topSheet(); if (t) reveal(t); gone.forEach(end); if (back) (d._was?.isConnected ? d._was : t)?.focus?.({ preventScroll: true });
}
export const closeSheets = () => { leave(stack[0]); for (const d of $$('dialog.sheet[open]')) d.close(); };
/**
 * 展开一层：沙盘页宽屏时自左栏向右展开、不罩住沙盘；别处为右侧抽屉，手机满屏；modal 则一律用对话框，罩住整页。
 * 看得见的始终只有一层：从左栏、地图、大事记点开的，换掉原来那一层；在面板里再点开的，上一层先收起来，左上角可以返回。
 * from 指明是从哪一层点开的；key 相同的只留一份（两份档案互相点来点去，不会越积越多）。
 */
export function sheet(html, { cls = '', label = '', modal = false, from = null, key = '' } = {}) {
  const H = modal ? null : host?.(), d = document.createElement(H ? 'section' : 'dialog'), top = topSheet(), off = e => { const r = d.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; }; d._was = document.activeElement;
  if (!modal && top) { const src = stack.includes(from) ? from : hit && top.contains(hit) ? top : null; leave(src ? stack[stack.indexOf(src) + 1] : stack[0]); if (key) leave(stack.find(x => x._key === key)); if (stack.length > 11) end(stack.shift()); if (topSheet()) hide(topSheet()); }
  d.className = `sheet ${H ? 'fly ' : ''}${cls}${top && !modal ? ' swap' : ''}`; if (label) d.setAttribute('aria-label', label); d.innerHTML = `<button class="shut" aria-label="关闭">${icon('x')}</button>${stack.length && !modal ? `<button class="bk">${icon('left')}返回</button>` : ''}${html}`;
  d.addEventListener('click', e => { const t = e.target; if (t.closest('.bk')) d.close(); else if (t.closest('.shut') || t === d && !H && off(e)) modal ? d.close() : closeSheets(); }); d.addEventListener('scroll', () => d.classList.toggle('scd', d.scrollTop > 4), { passive: true });
  if (modal) { document.body.append(d); d.addEventListener('close', () => d.remove()); d.showModal(); return d; }
  d._key = key; d.close = () => leave(d); d.addEventListener('close', e => { if (d._out || stack.includes(d)) { e.stopImmediatePropagation(); leave(d); } }); /* 按 Esc 时对话框自己先关了，这里补上收尾；补过的不再重来 */
  stack.push(d); if (H) { d.tabIndex = -1; d.setAttribute('role', 'dialog'); H.append(d); d.focus({ preventScroll: true }); } else { document.body.append(d); d.showModal(); } d.scrollTop = 0; return d;
}
addEventListener('keydown', e => { if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('dialog[open]')) return; const d = topSheet(); if (d) { e.preventDefault(); d.close(); } });
export async function copy(s) { try { await navigator.clipboard.writeText(s); return true; } catch { return false; } }

/** 八维雷达：sets = [{v:[8], c:颜色}] */
export function radar(sets, size = 280) {
  const c = size / 2, R = c - 34, pt = (i, r) => { const a = -Math.PI / 2 + i * Math.PI / 4; return [c + Math.cos(a) * r, c + Math.sin(a) * r]; }, poly = f => ABI.map((_, i) => pt(i, f(i)).map(v => v.toFixed(1)).join()).join(' ');
  return `<svg class="radar" viewBox="0 0 ${size} ${size}" role="img" aria-label="${esc(ABI.map((k, i) => k + sets.map(s => s.v[i]).join('对')).join('，'))}">${[25, 50, 75, 100].map(k => `<polygon points="${poly(() => R * k / 100)}" class="g"/>`).join('')}${ABI.map((_, i) => { const [x, y] = pt(i, R); return `<line x1="${c}" y1="${c}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" class="g"/>`; }).join('')}${sets.map(s => `<polygon points="${poly(i => R * s.v[i] / 100)}" fill="${s.c}" fill-opacity=".16" stroke="${s.c}" stroke-width="2" stroke-linejoin="round"/>${sets.length < 2 ? ABI.map((_, i) => { const [x, y] = pt(i, R * s.v[i] / 100); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.5" fill="${s.c}"/>`; }).join('') : ''}`).join('')}${ABI.map((k, i) => { const [x, y] = pt(i, R + 18); return `<text x="${x.toFixed(1)}" y="${(y + (sets.length < 2 ? -1 : 4)).toFixed(1)}">${k}</text>${sets.length < 2 ? `<text x="${x.toFixed(1)}" y="${(y + 13).toFixed(1)}" class="v">${sets[0].v[i]}</text>` : ''}`; }).join('')}</svg>`;
}
export const TEMPER = [['保守', '进取'], ['容易放弃', '坚韧'], ['信任别人', '猜忌'], ['节俭', '奢侈']];
export const temper = (sets) => PER.map((k, i) => `<div class="tmp"><span>${TEMPER[i][0]}</span><b>${sets.map(s => `<i style="left:${s.v[i]}%;background:${s.c}" title="${k} ${s.v[i]}"></i>`).join('')}</b><span>${TEMPER[i][1]}</span></div>`).join('');
/** 地区和分组的通行叫法：数据里的旧名只作键 */
const GN = { 九州: '中国', 寰宇: '世界', 欧罗巴: '欧洲', 新大陆: '美洲', 东瀛与朝鲜: '日本和朝鲜', 南洋: '东南亚', 两洋: '大西洋和太平洋', 西域吐蕃: '西域和吐蕃', 波斯中亚: '波斯和中亚', 两河近东: '两河流域和近东', 希腊马其顿: '希腊和马其顿', 法兰西: '法国', 不列颠: '英国', 德意志奥地利: '德国和奥地利', 伊比利亚: '西班牙和葡萄牙', 低地北欧: '荷兰和北欧', 东欧巴尔干: '东欧和巴尔干' };
export const gn = s => GN[s] || s;
export const seg = (name, opts, cur, cls = '') => `<div class="seg ${cls}" role="group" data-seg="${name}">${opts.map(([v, t]) => `<button data-v="${esc(v)}" aria-pressed="${String(v) === String(cur)}">${esc(t)}</button>`).join('')}</div>`;
/** 长计算切成小段，每段之后让浏览器先出一帧画面再接着算；不像定时器那样每次至少等四毫秒 */
let lane = null; const pend = []; export const breath = () => { if (!lane) { lane = new MessageChannel(); lane.port1.onmessage = () => pend.shift()?.(); } return new Promise(r => { pend.push(r); lane.port2.postMessage(0); }); };
/** 屏幕外的段落先按估计的高度占位，再趁空闲逐段量出真高，滚动条才不会跳 */
export const presize = els => { const L = [...els].filter(e => !e.style.containIntrinsicSize), idle = globalThis.requestIdleCallback || (f => setTimeout(f, 50)), go = () => { const e = L.shift(); if (!e || !e.getClientRects().length) return; e.style.contentVisibility = 'visible'; const h = e.offsetHeight; e.style.containIntrinsicSize = `auto ${h}px`; e.style.contentVisibility = ''; idle(go); }; idle(go); };
export const debounce = (f, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };
/** 一人之长处：至高之才具（八十五分以上者）与特质 */
export function tagsOf(p, n = 3, on = '') { const a = p.abi.map((v, i) => [v, i]).sort((x, y) => y[0] - x[0]), hi = a.filter(x => x[0] >= 85).slice(0, n > 2 ? 2 : 1); if (!hi.length) hi.push(a[0]); const T = (p.tr || []).slice(0, Math.max(0, n - hi.length)); if (on && !T.includes(on)) T.splice(Math.max(0, T.length - 1), T.length ? 1 : 0, on); return `<span class="tags">${hi.map(([v, i]) => `<em class="tag hi">${ABI[i]}<b>${v}</b></em>`).join('')}${T.map(t => `<em class="tag${t === on ? ' on' : ''}">${esc(t)}</em>`).join('')}</span>`; }
