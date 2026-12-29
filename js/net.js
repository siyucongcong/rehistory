// 取数据：同时最多取几份；一段时间没有动静就断开重连；失败隔一会儿再试；后台补取的会被别的下载挤慢，多等一阵才算断。所有开局要用的数据都从这里走
const LIM = 5, STALL = [12e3, 2e4, 3e4, 45e3], REST = [600, 2e3, 5e3]; let busy = 0; const line = [], live = new Set();
/** at 最近一次收到数据的时刻；again 已经自动重连过几次 */
export const net = { at: performance.now(), again: 0 };
const slot = low => busy < LIM ? (busy++, Promise.resolve()) : new Promise(r => low ? line.push(r) : line.unshift(r)), free = () => { const r = line.shift(); r ? r() : busy--; };
async function once(url, tick, low, stall) {
  await slot(low); const c = new AbortController(), o = { c, at: performance.now() }; live.add(o); let t; const arm = () => { o.at = performance.now(); clearTimeout(t); t = setTimeout(() => c.abort(), stall); }; arm();
  try { const r = await fetch(url, { signal: c.signal, priority: low ? 'low' : 'high' }); if (!r.ok) throw Object.assign(new Error(url + ' ' + r.status), { gone: r.status === 404 }); net.at = performance.now(); arm(); if (!r.body) return await r.json(); const rd = r.body.getReader(), L = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; L.push(value); n += value.length; net.at = performance.now(); arm(); tick?.(n); } return JSON.parse(await new Blob(L).text()); }
  finally { clearTimeout(t); live.delete(o); free(); }
}
export async function get(url, tick, low) { for (let k = 0; ; k++) try { return await once(url, tick, low, low ? 45e3 : STALL[k]); } catch (e) { if (e.gone || k >= REST.length) throw e; net.again++; tick?.(0); await new Promise(r => setTimeout(r, REST[k])); } }
/** 用户等不及：把没有动静的连接断开，马上重连 */
export const kick = () => { for (const o of live) if (performance.now() - o.at > 3e3) o.c.abort(); };
let open; /** 开局要用的数据到齐以后，才轮到地图上的画稿等锦上添花的东西 */
export const settled = new Promise(r => { open = r; }), settle = () => { open(); dispatchEvent(new Event('qssp-ready')); };
