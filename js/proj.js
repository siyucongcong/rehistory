// 世界图投影：圆柱、左右环绕。纬度四十度以内为墨卡托，以外逐渐收窄，高纬不致过分放大。世界单位：每经度 10；接缝在西经三十度。
const RAD = Math.PI / 180, DEG = 180 / Math.PI, A = 40, K = .62, M = a => Math.log(Math.tan(Math.PI / 4 + a * RAD / 2)) * DEG, iM = m => (Math.atan(Math.exp(m * RAD)) - Math.PI / 4) * 2 * DEG, MA = M(A);
export const LON0 = -30, WX = 3600, TOP = 78.5, BOT = -57;
const yd = lat => { const a = Math.abs(lat), v = a <= A ? M(a) : MA + (M(A + K * (a - A)) - MA) / K; return lat < 0 ? -v : v; }, Y0 = yd(TOP);
export const WY = (Y0 - yd(BOT)) * 10;
/** 经纬度 → 世界坐标 */
export const proj = (lon, lat) => [((lon - LON0) % 360 + 360) % 360 * 10, (Y0 - yd(lat)) * 10];
/** 世界坐标 → 经纬度 */
export const unproj = (x, y) => { const v = Y0 - y / 10, a = Math.abs(v), l = a <= MA ? iM(a) : A + (iM(MA + (a - MA) * K) - A) / K; return [((x / 10 + LON0 + 180) % 360 + 360) % 360 - 180, v < 0 ? -l : l]; };
/** 该纬度上，一纬度合若干世界单位（÷10 即相对赤道的放大率） */
export const scaleAt = lat => { const a = Math.abs(lat); return 1 / Math.cos((a <= A ? a : A + K * (a - A)) * RAD); };
/** 两地大圆距离（度） */
export const arcDeg = (a, b) => { const p = a[1] * RAD, q = b[1] * RAD, s = Math.sin((q - p) / 2), t = Math.sin((b[0] - a[0]) * RAD / 2); return 2 * Math.asin(Math.min(1, Math.sqrt(s * s + Math.cos(p) * Math.cos(q) * t * t))) * DEG; };
