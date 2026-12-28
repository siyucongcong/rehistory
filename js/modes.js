// 地图模式切换：政区图、真实地形图与各种数据图层。各页共用，所选模式记在本机
import { esc, icon, store } from './ui.js';
import { RAMP } from './mapview.js';
import { W } from './world.js';
import { popOf, foodOf, climOf, geoOf, density } from './land.js';

/** [号, 名称, 说明] */
export const MODES = [['poly', '政区图', '按各国和各方势力上色'], ['land', '真实地形', '山川、森林、草原、沙漠和海洋'], ['pop', '人口', '颜色越深，人口越密'], ['food', '收成', '颜色越深，粮食产量越高'], ['fort', '险要', '颜色越深，越容易守住'], ['mood', '民心', '偏红的地方容易造反']];
const NAME = Object.fromEntries(MODES.map(m => [m[0], m[1]])), ctls = new Set(); let cur = null;
export const modeNow = () => cur ??= NAME[store.get('mapmode', 'poly')] ? store.get('mapmode', 'poly') : 'poly';
/**
 * el 放切换器的容器；map 地图；o.lens(mode) 给出该图层的数据 {v, lo, hi, note}，没有则为 null；o.has(mode) 此刻有没有这个图层
 * 返回 { draw() 重画切换器, sync() 数据变了、重上色 }
 */
export function modeCtl(el, map, o) {
  const wide = matchMedia('(min-width:1100px)'); let open = null; const room = () => { const g = map.gut?.() || [0, 0]; return (map.w || innerWidth) - g[0] - g[1] >= 760; }, isOpen = () => open ?? (wide.matches && room() && store.get('modeopen', true));
  const apply = () => { const m = modeNow(), data = m !== 'poly' && m !== 'land', L = data && o.has(m) ? o.lens(m) : null; map.setMode(L ? m : data ? 'poly' : m, L); return L; };
  const draw = () => {
    const L = apply(), m = L ? modeNow() : map.mode, list = MODES.filter(x => x[0] === 'poly' || x[0] === 'land' || o.has(x[0])), op = isOpen(); el.classList.toggle('open', op);
    el.innerHTML = `<button class="mb" data-mo aria-expanded="${op}" title="${op ? '收起地图模式' : '切换地图模式'}"><i class="mth m-${m}"></i><span>${op ? '地图模式' : esc(NAME[m])}</span>${icon(op ? 'right' : 'left')}</button>${op ? `<div class="ml" role="group" aria-label="地图模式">${list.map(([k, n, d]) => `<button data-mm="${k}" aria-pressed="${k === m}" title="${esc(d)}"><i class="mth m-${k}"></i><span>${n}</span></button>`).join('')}</div>` : ''}${L ? `<div class="mg"><b style="background:linear-gradient(90deg,${RAMP[m].join(',')})"></b><p><span>${esc(L.lo)}</span><span>${esc(L.hi)}</span></p>${L.note && op ? `<small>${esc(L.note)}</small>` : ''}</div>` : ''}`;
  };
  el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if ('mo' in b.dataset) { open = !isOpen(); if (room()) { store.set('modeopen', open); open = null; } draw(); map.ld = 1; map.draw(); return; } cur = b.dataset.mm; store.set('mapmode', cur); if (!room()) open = false; for (const f of ctls) f(); });
  ctls.add(draw); wide.addEventListener('change', draw); draw(); return { draw, /** 开始推演时先收起，把地图让出来；传 false 恢复平时的习惯。不改用户记在本机的选择 */ fold: (v = true) => { open = v ? false : null; draw(); }, sync: () => { if (map.lens) apply(); } };
}

const c01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
/** 数据图层取值。y 为年份；推演中另给 ratio(i) 该州人口较开局的倍数、ord(i) 该州民心（0–100，无人统治为负）、clim(i) 收成指数 */
export function landLens(k, y, { ratio, ord, clim } = {}) {
  const v = new Float32Array(W.p.length).fill(-1);
  if (k === 'pop') { const P = popOf(y); for (const { i } of W.p) v[i] = c01(Math.log(density(i, P[i] * (ratio ? ratio(i) : 1)) / .4) / Math.log(1000)); return { v, lo: '稀少', hi: '稠密', note: '按每平方公里的人数分深浅，最浅不到 1 人，最深超过 300 人。' }; }
  if (k === 'food') { const F = foodOf(y), C = climOf(y); for (const { i } of W.p) v[i] = c01((F[i] * (clim ? clim(i) : C[i]) - .8) / 4); return { v, lo: '缺粮', hi: '粮仓', note: '按产粮能力分深浅，已算上当时的气候冷暖。' }; }
  if (k === 'fort') { const G = geoOf(y).fort; for (const { i } of W.p) { let h = 0, n = 0; for (const e of W.adj[i]) if (!e.e.far) { h += e.e.hard; n++; } v[i] = c01(.62 * G[i] / 4 + .62 * Math.max(0, (n ? h / n : .8) - .12)); } return { v, lo: '无险可守', hi: '易守难攻', note: '城防、关隘和进出道路的险阻合在一起算。' }; }
  if (k === 'mood') { if (!ord) return null; for (const { i } of W.p) { const o = ord(i); if (o >= 0) v[i] = c01(o / 100); } return { v, lo: '动荡', hi: '安定', note: '偏红的地方容易造反，灰白的没有人占领。' }; }
  return null;
}
