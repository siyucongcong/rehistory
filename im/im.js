// 沉浸式 · 总控：一条条放事件——镜头移到当事君主的疆域，地图上演小戏，底部弹出对话框。沙盘推演与历史重演共用
import { $, esc, rich, seal, icon, store, calm } from '../js/ui.js';
import { W, WX } from '../js/world.js';
import { Stage } from './fx.js';
import { hasFace, faceHTML, fillFace, faceCanvas, facesReady, warm } from './paint.js';

// —— 头像：第一次用到时才载入画像程序 ——
let who = null, loading = null; const pics = new Map(), wait = ms => new Promise(r => setTimeout(r, ms));
const ready = () => loading ??= Promise.all([import('./who.js'), facesReady]).then(([m]) => { who = m; }).catch(e => { console.error(e); });
const urlOf = (p, mood, age) => { try { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(who.face(p, { mood, age }).replace('<svg ', '<svg width="240" height="288" ')); } catch { return ''; } };
/** 画在地图上的头像：先栅格化成小图存着 */
function pic(p) { let o = pics.get(p.id); if (!o) { if (!who) return null; if (pics.size > 260) pics.clear(); pics.set(p.id, o = { cv: null }); if (hasFace(p.id)) { faceCanvas(p.id).then(c => { c.t0 = performance.now(); o.cv = c; }, () => { pics.delete(p.id); }); return null; } const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = 240; c.height = 288; c.getContext('2d').drawImage(im, 0, 0, 240, 288); c.t0 = performance.now(); o.cv = c; }; im.src = urlOf(p, 'calm'); } return o.cv; }
/** 某人在图上的样子：有画像的给画像，没有的写姓氏 */
export const faceOf = P => q => { const p = q?.id && P(q.id); return { n: q?.n || '', id: q?.id, img: p ? () => pic(p) : null }; };

let on = store.get('im', true); const all = new Set();
/** 沉浸式开关：两种模式共用，默认打开 */
export const immersed = () => on;
export function setImmersed(v) { on = !!v; store.set('im', on); for (const m of all) m.root.classList.toggle('im-m', on); if (!on) for (const m of all) m.close(); else ready(); }
export const imButton = () => `<button class="imb-t" data-a="im" aria-pressed="${on}" title="${on ? '每件事都在地图上演出来，也可以只跟随一国。点一下关闭' : '打开后，每件事都会在地图上演出来，也可以只跟随一国'}">${EYE}<span>沉浸</span></button>`;
const EYE = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H11l-5 4v-4H4z"/><path d="M8 9h8M8 12.4h5"/></svg>';
/** 翻到下一条：自动按时间走，手动等人点。两种模式共用，记在本机 */
let auto = store.get('imauto', true); const markAuto = m => { m.el.classList.toggle('hand', !auto); const b = $('.ima', m.el); b.setAttribute('aria-pressed', auto); b.setAttribute('aria-label', auto ? '自动播放下一条，点一下改为手动' : '手动点下一条，点一下改为自动'); b.title = auto ? '自动播放中，点一下停住，改为手动' : '手动，点“下一条”才继续；点一下齿轮，改为自动'; };
/** 拖过地图以后，隔多久回到自动聚焦（毫秒） */
const ROAM = 10000;
/** 每件事放多久（秒），按轻重 */
const LEN = [0, 1.9, 2.7, 3.5, 4.4, 5.2];

export class Im {
  /** o: {dock() 控制条高度, unit 本月/本年, ctx() 文字设色} */
  constructor(root, map, o) {
    this.root = root; this.map = map; this.o = o; this.st = $('.stage', root); this.fx = new Stage(map); this.tok = 0; this.free = false; all.add(this); root.classList.toggle('im-m', on); if (on) ready();
    const d = this.el = document.createElement('div'); d.className = 'imd'; d.im = this; d.setAttribute('role', 'region'); d.setAttribute('aria-label', '正在发生的事'); d.innerHTML = '<figure class="imp"></figure><div class="imc"><header></header><p class="imx" aria-live="polite"></p><p class="imw"></p><footer><span class="imn"></span><button data-im="auto" class="ima"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" stroke="currentColor" stroke-width="1" stroke-linejoin="round" fill-rule="evenodd" d="M19.3 10.0L22.4 10.2L22.4 13.8L19.3 14.0L18.6 15.7L20.7 18.1L18.1 20.7L15.7 18.6L14.0 19.3L13.8 22.4L10.2 22.4L10.0 19.3L8.3 18.6L5.9 20.7L3.3 18.1L5.4 15.7L4.7 14.0L1.6 13.8L1.6 10.2L4.7 10.0L5.4 8.3L3.3 5.9L5.9 3.3L8.3 5.4L10.0 4.7L10.2 1.6L13.8 1.6L14.0 4.7L15.7 5.4L18.1 3.3L20.7 5.9L18.6 8.3ZM15.4 12a3.4 3.4 0 1 0-6.8 0a3.4 3.4 0 1 0 6.8 0Z"/></svg></button><button data-im="pick" class="pk" hidden>另选一国</button><button data-im="next" class="go">下一条</button></footer></div><figure class="imp r"></figure><i class="imbar"></i><button data-im="cam" class="imv"><span></span><i></i></button>'; this.st.append(d); markAuto(this); this.view(false);
    d.addEventListener('click', e => { const b = e.target.closest('[data-im]'); if (!b) return; e.stopPropagation(); if (b.dataset.im === 'cam') { this.home(); return; } if (b.dataset.im === 'auto') { auto = !auto; store.set('imauto', auto); for (const m of all) { markAuto(m); m.pace?.(); } return; } if (b.dataset.im === 'pick') { this.o.pick?.(); return; } if (d.classList.contains('quiet')) { this.o.seek?.(); return; } this.nx = 1; if (this.still) this.o.resume?.(); });
    // 自己拖动、缩放过地图，镜头就先不抢
    let from = null; const up = e => { if (!from || e.pointerId !== from.id) return; const m = from.m; from = null; if (m) this.roam(); };
    map.ov.addEventListener('pointerdown', e => { if (!from) from = { id: e.pointerId, x: e.clientX, y: e.clientY, m: 0 }; }); addEventListener('pointermove', e => { if (from && !from.m && e.pointerId === from.id && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 5) { from.m = 1; this.roam(true); } }); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    map.ov.addEventListener('wheel', () => this.roam(!!from?.m), { passive: true }); $('.zoom', root)?.addEventListener('click', () => this.roam()); new ResizeObserver(() => this.st.style.setProperty('--imh', d.classList.contains('on') ? d.offsetHeight + 'px' : '0px')).observe(d);
  }
  /** 逐条演。L 诸事，c：{cast(一条)→戏, apply(一条) 地图随之改变, alive() 是否还该继续, show(一条) 该不该演——不该演的只让地图跟着变, skip(一条) 同左, hold() 有卡片开着就等, speed 时长倍数, when(一条) 日期}。演完返回 null；中途停下，返回还没演的 */
  async run(L, c) {
    const my = ++this.tok, live = () => my === this.tok && on && c.alive(); clearTimeout(this.idle); await Promise.race([ready(), wait(2500)]); this.still = 0; const vis = c.show ? L.map(l => !!c.show(l)) : L.map(() => true), n0 = vis.filter(Boolean).length; let k = 0;
    for (let i = 0; i < L.length; i++) {
      if (!live()) return this.cut(L.slice(i)); const l = L[i]; if (!vis[i]) { c.skip?.(l); continue; } let o = null; try { o = c.cast(l); } catch (e) { console.error(e); } k++; if (!o) { c.apply?.(l); continue; }
      const sp = c.speed, T = LEN[Math.min(5, l.x.w)] * o.T * sp; this.nx = 0; c.before?.(l, o); const n = this.say(l, o, c, k - 1, n0, sp), all = Math.max(T + .35 * sp, (.7 + n * .062) * Math.min(1, sp) * (sp > 1 ? sp * .8 : 1)); const g = this.see(o, Math.round(Math.min(1.1, sp + .1) * 720)); if (g > 60) { await wait(g * .5); if (!live()) return this.cut(L.slice(i)); }
      this.star(o); this.fx.play(o.E, T); let t = 0; this.bar(auto ? all : 0); this.pace = () => { if (auto) t = Math.min(t, all - .9); this.bar(auto ? all - t : 0, t / all); }; let last = performance.now(), done = false; const turn = () => { if (!done) { done = true; c.apply?.(l, T * 1000); } };
      while ((t < all || !auto) && !this.nx) { await wait(40); if (!live()) { if (t > all * .6) turn(); return this.cut(L.slice(done ? i + 1 : i)); } const now = performance.now(); if (!c.hold?.()) t += Math.min(.4, (now - last) / 1000); last = now; if (t >= T * (o.turn ?? .4)) turn(); }
      this.pace = null; turn();
    }
    this.idle = setTimeout(() => { if (my === this.tok) this.hush(); }, 1500); return null;
  }
  /** 跟随的国家没了：交代结局，再问接着看谁。o：{was 末代君主, wf 国, to 接着看的君主, tf 国, tag, text, when, name}，c 同 run。时间到、点了“跟随某国”或另选了一国，返回真；中途停下返回假 */
  async over(o, c) {
    const my = ++this.tok, live = () => my === this.tok && on && c.alive(), d = this.el; clearTimeout(this.idle); await Promise.race([ready(), wait(2500)]); if (!live()) return false; this.still = 0; this.nx = 0; this.fx.end();
    this.say({ x: { w: 3, t: [o.text] } }, { f: o.wf, lord: o.was, vs: o.to, vf: o.tf, mood: 'sad', vm: 'calm', tag: [o.tag, '#3a3f55'], E: { type: 'mourn' } }, { ...c, when: () => o.when, sub: () => '', an: null }, 0, 1, 1); d.classList.add('ask'); $('.pk', d).hidden = false; $('.go', d).textContent = `跟随${o.name}`; this.st.style.setProperty('--imh', d.offsetHeight + 'px');
    const T = 9; let t = 0, last = performance.now(); this.pace = () => { t = 0; this.bar(auto ? T : 0); }; this.pace(); while ((t < T || !auto) && !this.nx) { await wait(40); if (!live()) { this.cut(null); return false; } const now = performance.now(); if (!c.hold?.()) t += Math.min(.4, (now - last) / 1000); last = now; } this.pace = null; this.bar(0); return true;
  }
  /** 这一步没有事发生：翻一页日历，写明日期，免得看起来像没点上。o：{big 大字, small 小字, when 日期, text, more} */
  quiet(o) {
    this.tok++; clearTimeout(this.idle); this.still = 0; this.pace = null; this.bar(0); this.fx.end(); this.el.classList.remove('ask'); $('.pk', this.el).hidden = true; const d = this.el, first = !d.classList.contains('on'), [L, R] = d.querySelectorAll('.imp'); R.hidden = true; R.dataset.k = L.dataset.k = ''; L.hidden = false; L.className = 'imp cal'; L.innerHTML = `<span><small>${esc(o.small)}</small><b>${esc(o.big)}</b></span>`;
    $('header', d).innerHTML = `<b>${esc(o.title)}</b><time>${esc(o.when)}</time>`; const x = $('.imx', d), w = $('.imw', d); x.classList.remove('big'); x.textContent = o.text; w.hidden = !o.more; w.textContent = o.more || ''; $('.imn', d).textContent = ''; $('.go', d).textContent = '到下一件事'; d.style.setProperty('--c', '#1f3f8f'); d.classList.remove('grave'); d.classList.add('on', 'quiet'); this.st.classList.add('im-on'); this.st.style.setProperty('--imh', d.offsetHeight + 'px'); if (first) this.map.relabel?.();
  }
  get calm() { return this.el.classList.contains('on') && this.el.classList.contains('quiet'); }
  /** 自己拖动、缩放了地图：镜头先不抢，过十秒再回到自动聚焦。held 为手还没松开，先不倒数 */
  roam(held) {
    clearTimeout(this.back); this.run0?.cancel(); this.view(true); if (held) return; this.back = setTimeout(() => this.home(), ROAM);
    this.run0 = $('.imv i', this.el).animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: ROAM, fill: 'forwards' });
  }
  /** 回到自动聚焦；这件事还在演，就把镜头移回去 */
  home() { if (!this.free) return; clearTimeout(this.back); this.run0?.cancel(); this.view(false); if (this.cur && !this.still && !this.calm && this.el.classList.contains('on')) this.see(this.cur, 720); }
  view(free) { this.free = free; const b = $('.imv', this.el); b.classList.toggle('free', free); b.disabled = !free; b.firstChild.textContent = free ? '自由拖拽' : '自动聚焦'; b.title = free ? '镜头暂时不跟随事件；点一下，马上回到自动聚焦' : ''; }
  /** 停在半路：对话框和画面都留着 */
  cut(rest) { this.still = 1; this.pace = null; this.bar(0); if (!on) this.close(); return rest; }
  /** 正在演的这件事里的几位，地图拉得再远也写着名字 */
  star(o) { const S = [o.f, o.vf, o.lord?.id, o.vs?.id].filter(v => v != null && v !== -1 && v !== ''), k = S.join(); if (this.map.star?.key === k) return; const V = new Set(S); V.key = k; this.map.star = V; this.map.relabel?.(); }
  /** 无事可说：收起 */
  hush() { clearTimeout(this.idle); this.cur = null; this.map.star = null; this.el.classList.remove('on'); this.st.classList.remove('im-on'); this.st.style.setProperty('--imh', '0px'); this.fx.end(); this.map.relabel?.(); }
  close() { this.tok++; this.hush(); }
  bar(s, at = 0) { const b = $('.imbar', this.el); b.style.transition = 'none'; b.style.transform = `scaleX(${s ? at : 0})`; if (s && !calm.matches) { b.offsetWidth; b.style.transition = `transform ${s}s linear`; b.style.transform = 'scaleX(1)'; } }
  /** 写对话框 */
  say(l, o, c, i, n, sp) {
    const d = this.el, first = !d.classList.contains('on'), [L, R] = d.querySelectorAll('.imp'), P = c.P, por = (el, q, f, mood) => { const p = q?.id && P(q.id), key = `${q?.id || q?.n || ''}|${mood}|${f}`; if (!q && f < 0) { el.hidden = true; el.dataset.k = ''; return; } el.hidden = false; if (el.dataset.k === key) return; el.dataset.k = key; const pt = p && who && hasFace(p.id), u = pt || (p && who ? urlOf(p, mood) : ''); el.style.setProperty('--c', f >= 0 ? c.col(f) : '#56606e'); el.innerHTML = u ? `${pt ? faceHTML(p.id, esc(q.n), mood) : `<img alt="${esc(q.n)}" src="${u}">`}${f >= 0 ? seal(c.ch(f), c.col(f)) : ''}` : seal(f >= 0 ? c.ch(f) : [...q.n || '史'][0], f >= 0 ? c.col(f) : '#56606e', 'xl'); if (pt) fillFace(el); el.classList.toggle('no', !u); el.classList.toggle('pd', !!pt); el.classList.remove('in'); el.offsetWidth; el.classList.add('in'); };
    if (d.classList.contains('quiet')) { d.classList.remove('quiet'); L.classList.remove('cal'); } d.classList.remove('ask'); $('.pk', d).hidden = true; $('.go', d).textContent = '下一条'; por(L, o.lord, o.f, o.mood); const same = o.vs && o.lord && (o.vs.id ? o.vs.id === o.lord.id : o.vs.n === o.lord.n); por(R, same ? null : o.vs, o.vs && !same ? o.vf >= 0 ? o.vf : o.vs.id ? o.f : -1 : -1, o.vm || 'calm');
    $('header', d).innerHTML = `<b>${esc(o.lord?.n || (o.f >= 0 ? c.name(o.f) : '') || '史书')}</b>${o.f >= 0 && c.sub(o.f, o) ? `<span>${esc(c.sub(o.f, o))}</span>` : ''}<em style="--t:${o.tag[1]}">${esc(o.tag[0])}</em><time>${esc(c.when(l))}</time>`;
    const x = $('.imx', d), w = $('.imw', d), F = { color: c.col }; x.classList.toggle('big', l.x.w >= 4); d.classList.add('on'); const X = c.an?.() && l.x.x?.length ? l.x.x : null; w.innerHTML = ''; w.hidden = !X; if (c.brief) short(x, l.x.t || [], F); else x.innerHTML = rich(l.x.t || [], F); window.I18N?.now(x); if (X) why(w, X, F); const len = x.textContent.length; if (sp > .6 && !calm.matches) type(x, Math.min(34, 900 / Math.max(12, x.textContent.length)) * Math.min(1.2, sp)); $('.imn', d).textContent = n > 1 ? `${i + 1} / ${n}` : ''; d.style.setProperty('--c', o.f >= 0 ? c.col(o.f) : '#56606e'); d.classList.toggle('grave', o.E.type === 'mourn'); this.st.classList.add('im-on'); this.st.style.setProperty('--imh', d.offsetHeight + 'px'); if (first) this.map.relabel?.(); return len;
  }
  /** 镜头：把当事君主的都城、事发地与周围的疆土收进画面。返回这一程要走多久 */
  see(o, ms) {
    this.cur = o;
    const m = this.map; if (o.free || this.free || !m.w) return 0; let b; if (o.whole) { b = m.box(m.must?.(), m.focus?.() || undefined); } else if (o.pts) { const x0 = o.pts[0][0], X = o.pts.map(p => x0 + m.dx(x0, p[0])), Y = o.pts.map(p => p[1]); b = [Math.min(...X) - 14, Math.min(...Y) - 14, Math.max(...X) + 14, Math.max(...Y) + 14]; } else {
      const seat = i => W.p[m.scene.seat[i]], N = [...new Set(o.nodes)].filter(i => m.scene.seat[i] != null); if (!N.length) return 0; const c0 = seat(N[0]), far = i => { const p = seat(i); return Math.hypot(m.dx(c0.x, p.x), p.y - c0.y); }, tight = ['battle', 'submit', 'retreat', 'revolt', 'quell', 'split', 'slain'].includes(o.E.type), K = N.filter(i => far(i) < (tight ? 260 : 900)), R = o.wide ? 330 : tight ? 60 : 130, land = this.own?.(o.f) || []; b = m.box(null, [...K, ...land.filter(i => far(i) < R), .../* 锁定了国家：整个疆域也收进来，打仗时只收战场四周的 */ (this.realm?.() || []).filter(i => !tight || far(i) < 330)]);
    }
    const wide = innerWidth < 700 ? 120 : 165, tall = wide * .5; let [x0, y0, x1, y1] = b; if (x1 - x0 < wide) { const c = (x0 + x1) / 2; x0 = c - wide / 2; x1 = c + wide / 2; } if (y1 - y0 < tall) { const c = (y0 + y1) / 2; y0 = c - tall / 2; y1 = c + tall / 2; } y0 -= (y1 - y0) * .16; // 头顶留出旗帜和印记的位置
    const [L, R] = m.free(), pad = innerWidth < 700 ? [Math.max(m.pad[0], 50), m.pad[1]] : [Math.max(m.pad[0], 78), m.pad[1]], pad0 = m.pad, h = this.el.offsetHeight + 26, fw = m.w - L - R, fh = m.h - pad[0] - pad[1] - h, k = Math.min(fw * .93 / (x1 - x0), fh * .93 / (y1 - y0)), S = WX * m.k, cx = m.sx((x0 + x1) / 2), cy = (y0 + y1) / 2 * m.k + m.y, tx = L + fw / 2, ty = pad[0] + fh / 2; m.moved = true;
    if (Math.abs(cx - tx) < fw * .13 && Math.abs(cy - ty) < fh * .15 && m.k / k > .72 && m.k / k < 1.35 && S) return 0; m.pad = [pad[0], pad[1] + h]; const hd = m.head, mu = m.must; m.head = null; m.look([x0, y0, x1, y1], ms, 1); m.head = hd; m.must = mu; m.pad = pad0; return ms;
  }
}
// —— 精简：对话框只留要点，全文在右侧大事记里 ——
/** 去掉括号里的细目和史书注 */
function bare(L) { const o = []; let k = 0; for (const x of L) { if (typeof x !== 'string') { if (!k && !x.note) o.push(x); continue; } let s = ''; for (const ch of x) { if (ch === '（') k++; else if (ch === '）') k = Math.max(0, k - 1); else if (!k) s += ch; } if (s) o.push(s); } return o; }
/** 按句号分句 */
function parts(L) { const o = [[]]; for (const x of L) { if (typeof x !== 'string') { o.at(-1).push(x); continue; } const S = x.split(/(?<=。)/); for (const s of S) { o.at(-1).push(s); if (s.endsWith('。')) o.push([]); } } return o.filter(q => q.length); }
const plain = q => q.map(x => typeof x === 'string' ? x : x.n || x.b || '').join(''), fits = (el, n) => el.scrollHeight <= parseFloat(getComputedStyle(el).lineHeight) * n + 3;
/** 正文：先去注，再放不下就省掉交战地点和援军，胜负始终留着 */
function short(el, L, F) {
  let S = parts(L.filter(x => !x.note)); const put = () => { el.innerHTML = rich(S.flat(), F); window.I18N?.now(el); return fits(el, 3); }; if (put()) return; const war = S.some(q => /交战，/.test(plain(q)));
  if (war) { S = S.map(q => { const i = q.findIndex(x => typeof x === 'string' && x.includes('交战，')); return i < 0 || !/^双方在/.test(plain(q)) ? q : [q[i].slice(q[i].indexOf('交战，') + 3), ...q.slice(i + 1)].filter(Boolean); }); put(); } else while (S.length > 1) { S.pop(); if (put()) return; }
}
/** 缘由：胜负对比只列名目，胜算只报一个数；两行之内能放几句放几句，不留半截话 */
function why(el, L, F) {
  const S = parts(bare(L)).map((q, i) => { const s = plain(q), p = /胜算约 ?(\d+%)/.exec(s); if (/^合计下来/.test(s)) return { i, r: 1, q: [p ? `攻方胜算约 ${p[1]}。` : s] }; if (/赢在|吃亏在|并不占优/.test(s)) return { i, r: 0, q: q.map(x => typeof x === 'string' && x.includes('将领专长') ? x.split('，').map(g => /将领(?!专长)/.test(g) ? g.replace(/、将领专长|将领专长、/, '') : g).join('，') : x) }; return { i, r: 2 + i, q }; }), on = [];
  const put = A => { el.innerHTML = rich(A.sort((a, b) => a.i - b.i).flatMap(x => x.q), F); window.I18N?.now(el); return fits(el, 2); }; for (const x of S.sort((a, b) => a.r - b.r)) if (put([...on, x]) || !on.length) on.push(x); put(on); el.hidden = !el.innerHTML;
}
/** 逐字显出，不改动其中可点的人名地名 */
function type(el, per) { const N = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); while (w.nextNode()) N.push(w.currentNode); let i = 0; for (const n of N) { const f = document.createDocumentFragment(); for (const ch of n.data) { const s = document.createElement('i'); s.className = 'c'; s.style.animationDelay = `${Math.round(i++ * per)}ms`; s.textContent = ch; f.append(s); } n.replaceWith(f); } }
