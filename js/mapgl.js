// 沙盘的显卡画法（WebGL2）。视野变了先画三张底稿：州号图（每个像素属于哪一州）、界线图（离各类界线多远）、缘距图（离疆域边缘多远）；
// 再合成一遍：按州号查表得色，按远近描线。局面变了只换一张小表，不必重拼图形，所以拖动、缩放、推演都很轻。
// 浏览器不支持时 glmap() 返回 null，地图照旧用二维画布来画。两个页面共用这一块画布，谁在前台就归谁。
import { W, WX, WY, line, level } from './world.js';

const NP = 1024, ROWS = 5, PAL = 512, GX = 12, GY = 6, AT = 2048, SCR = 1024;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, grow = (b, q) => { b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[2]); b[3] = Math.max(b[3], q[3]); };
export const TW = NP, TROWS = ROWS, PW = PAL;

// —— 着色程序 ——
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
/** 州表：每州一列。零行 今主、旧主、局中之州、列国；一行 前锋圆心与起止半径；二行 起时、历时、种子、标志；三行 治所坐标；四行 图层颜色、政区号 */
const TABLE = `uniform sampler2D P; uniform float T; const float WX = ${WX}.;
vec4 row(int j, int r) { return texelFetch(P, ivec2(j, r), 0); }
float front(int j, vec2 w, float K, out float e) {
  vec4 n = row(j, 2); float t = n.y > 0. ? (T - n.x) / n.y : 2.; e = 1.; if (t <= 0.) return -1e4; if (t >= 1.) return 1e4;
  e = t < .5 ? 2. * t * t : 1. - 2. * (1. - t) * (1. - t); vec4 m = row(j, 1); vec2 v = w - m.xy; v.x -= WX * floor(v.x / WX + .5);
  float r = length(v), a = r > .001 ? atan(v.y, v.x) : 0.; if (a < 0.) a += 6.2831853;
  float g = (m.w - m.z) * .1 * min(1., e * 4.), p5 = a * 5. + n.z, p11 = a * 11. + n.z * 2.3 + e * 3., p17 = a * 17. + n.z * .7;
  float R = m.z + (m.w - m.z) * e + g * (sin(p5) * .5 + sin(p11) * .3 + sin(p17) * .2), D = g * (cos(p5) * 2.5 + cos(p11) * 3.3 + cos(p17) * 3.4);
  return (R - r) / sqrt(1. + D * D / max(r * r, 1.)) * K;
}
bool moving(int j) { vec4 n = row(j, 2); return n.y > 0. && T < n.x + n.y; }
int own(int j, vec2 w, float K) { vec4 r = row(j, 0); float e; return int(r.x == r.y || front(j, w, K, e) > 0. ? r.x : r.y); }
`;
const PLACE = `uniform vec4 V; uniform vec2 Z; vec4 at(vec2 p) { return vec4(p.x / Z.x * 2. - 1., 1. - p.y / Z.y * 2., 0., 1.); } vec2 px(vec2 q) { return vec2(q.x + V.w, q.y) * V.x + V.yz; }
`;
const FULL = HEAD + `void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(p, 0., 1.); }`;

/** 州号图：每段界线与治所连成三角，正反相抵，累加之后恰好得州号，不必事先切三角 */
const ID_V = HEAD + TABLE + PLACE + `layout(location=0) in vec4 ab; layout(location=1) in vec2 lr; uniform float side; flat out float id;
void main() { id = side < .5 ? lr.x : lr.y; if (id < .5) { gl_Position = vec4(2., 2., 0., 1.); return; } vec2 q = gl_VertexID == 0 ? row(int(id), 3).xy : (gl_VertexID == 1) == (side < .5) ? ab.xy : ab.zw; gl_Position = at(px(q)); }`;
const ID_F = HEAD + `flat in float id; out vec4 o; void main() { float s = gl_FrontFacing ? 1. : -1., h = floor(id / 32.); o = vec4(id - h * 32., h, 0., 0.) * s; }`;

/** 界线图与缘距图：每段界线画成一条胶囊，存“离它多近”，同类取最近 */
const LINE_V = HEAD + TABLE + PLACE + `layout(location=0) in vec4 ab; layout(location=1) in vec2 lr; uniform float R; uniform ivec4 F; flat out vec4 g; flat out ivec4 c;
int kind(vec4 p, vec4 q, int l, int r, int a, int b) { if (a > 0 || b > 0) return a != b ? 1 : p.z == q.z && p.z > 0. ? 0 : 3; if (p.z == q.z && p.z > 0.) return F.y > 0 ? 4 : 0; if (F.x > 0 && p.w != q.w) return 2; return row(l, 4).w != row(r, 4).w ? 3 : 4; }
void main() {
  int l = int(lr.x), r = int(lr.y); bool sea = l == 0 || r == 0; vec4 p = row(l, 0), q = row(r, 0); vec2 a = px(ab.xy), b = px(ab.zw); g = vec4(a, b); bool mv = l > 0 && p.x != p.y && moving(l) || r > 0 && q.x != q.y && moving(r); int k = 0, hot = int(row(l, 2).w) / 4 != int(row(r, 2).w) / 4 ? 1 : 0; bool no = false;
  if (F.w == 0) { if (!sea) { k = mv ? -1 : kind(p, q, l, r, int(p.x), int(q.x)); no = k == 0 && F.z == 0 && hot == 0; } c = ivec4(l, r, k, (sea ? 1 : 0) + hot * 2); }
  else { bool o = mv || (sea ? max(p.x, q.x) > 0. : p.x != q.x), n = F.x > 0 && (sea ? max(p.w, q.w) > 0. : p.w != q.w); no = !(o || n || sea && F.z > 0); c = ivec4(l, r, mv ? -1 : o ? 1 : 0, (sea ? 1 : 0) + (n ? 2 : 0)); }
  if (no) { gl_Position = vec4(2., 2., 0., 1.); return; }
  vec2 t = b - a; float L = length(t); t = L > 1e-3 ? t / L : vec2(1., 0.); vec2 u = vec2(-t.y, t.x); float s = (gl_VertexID & 1) == 0 ? -1. : 1.; gl_Position = at((gl_VertexID < 2 ? a - t * R : b + t * R) + u * s * R);
}`;
const NEAR = `float far(vec4 g, vec2 p, out float t) { vec2 v = g.zw - g.xy; float L = dot(v, v); t = L > 0. ? clamp(dot(p - g.xy, v) / L, 0., 1.) : 0.; return length(p - g.xy - v * t); }
`;
const LINE_F = HEAD + TABLE + NEAR + `flat in vec4 g; flat in ivec4 c; uniform vec4 V; uniform vec2 Z; uniform float R; uniform ivec4 F; layout(location=0) out vec4 o1; layout(location=1) out vec4 o2;
void main() { vec2 p = vec2(gl_FragCoord.x, Z.y - gl_FragCoord.y); float t, s = max(0., 1. - far(g, p, t) / R); int k = c.z; if (k < 0) { vec2 w = (p - V.yz) / V.x; int a = own(c.x, w, V.x), b = own(c.y, w, V.x); vec4 m = row(c.x, 0), n = row(c.y, 0); k = a > 0 || b > 0 ? a != b ? 1 : m.z == n.z && m.z > 0. ? 0 : 3 : m.z == n.z && m.z > 0. ? (F.y > 0 ? 4 : 0) : F.x > 0 && m.w != n.w ? 2 : row(c.x, 4).w != row(c.y, 4).w ? 3 : 4; } o1 = vec4(k == 1, k == 2, k == 3, k == 4) * s; o2 = vec4((c.w & 1) == 1 ? s : 0., s, 0., (c.w & 2) == 2 ? s : 0.); }`;
const BAND_F = HEAD + TABLE + NEAR + `flat in vec4 g; flat in ivec4 c; uniform vec4 V; uniform vec2 Z; uniform float R; out vec4 o;
void main() { vec2 p = vec2(gl_FragCoord.x, Z.y - gl_FragCoord.y); float t, s = max(0., 1. - far(g, p, t) / R); int k = c.z; bool sea = (c.w & 1) == 1; if (k < 0) { vec2 w = (p - V.yz) / V.x; int a = own(c.x, w, V.x), b = own(c.y, w, V.x); k = sea ? (a + b > 0 ? 1 : 0) : a != b ? 1 : 0; } o = vec4(k == 1 ? s : 0., (c.w & 2) == 2 ? s : 0., sea ? s : 0., 0.); }`;
/** 江河：宽窄按大小分级，存覆盖多少 */
const RIV_V = HEAD + PLACE + `layout(location=0) in vec4 ab; layout(location=1) in float gr; uniform vec4 Q; flat out vec4 g; flat out float h;
void main() { h = clamp((.35 + .42 * gr) * Q.x, .5, 5.) * Q.y * .5; if (gr < Q.z) { gl_Position = vec4(2., 2., 0., 1.); return; } vec2 a = px(ab.xy), b = px(ab.zw), t = b - a; g = vec4(a, b); float L = length(t), R = h + 1.; t = L > 1e-3 ? t / L : vec2(1., 0.); vec2 u = vec2(-t.y, t.x); float s = (gl_VertexID & 1) == 0 ? -1. : 1.; gl_Position = at((gl_VertexID < 2 ? a - t * R : b + t * R) + u * s * R); }`;
const RIV_F = HEAD + NEAR + `flat in vec4 g; flat in float h; uniform vec2 Z; layout(location=0) out vec4 o1; layout(location=1) out vec4 o2; void main() { float t, s = far(g, vec2(gl_FragCoord.x, Z.y - gl_FragCoord.y), t); o1 = vec4(0.); o2 = vec4(0., 0., clamp(min(s + h, .5) - max(s - h, -.5), 0., 1.), 0.); }`;
/** 直接描在成图上的线：史实疆界、长城、海路（可断续、可成点） */
const STR_V = HEAD + PLACE + `layout(location=0) in vec4 ab; layout(location=1) in float s0; uniform float h; flat out vec4 g; flat out vec2 l;
void main() { vec2 a = px(ab.xy), b = px(ab.zw), t = b - a; g = vec4(a, b); float L = length(t), R = h + 1.; l = vec2(s0 * V.x, L); t = L > 1e-3 ? t / L : vec2(1., 0.); vec2 u = vec2(-t.y, t.x); float s = (gl_VertexID & 1) == 0 ? -1. : 1.; gl_Position = at((gl_VertexID < 2 ? a - t * R : b + t * R) + u * s * R); }`;
const STR_F = HEAD + NEAR + `flat in vec4 g; flat in vec2 l; uniform vec2 Z, D; uniform float h; uniform vec4 col; out vec4 o;
void main() { float t, s = far(g, vec2(gl_FragCoord.x, Z.y - gl_FragCoord.y), t), a = l.x + t * l.y, c = 1.; if (D.y > 0.) { float P = D.x + D.y, m = mod(a, P); if (D.x < .5) { m = min(m, P - m); s = length(vec2(s, m)); } else c = clamp(min(m, D.x - m) + .5, 0., 1.); } o = vec4(col.rgb, col.a * c * clamp(min(s + h, .5) - max(s - h, -.5), 0., 1.)); }`;
/** 地形底图：一块一块贴 */
const TIL_V = HEAD + PLACE + `uniform vec4 q, u; out vec2 t; void main() { vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1); t = u.xy + c * u.zw; gl_Position = at(px(q.xy + c * q.zw)); }`;
const TIL_F = HEAD + `uniform sampler2D A; in vec2 t; out vec4 o; void main() { o = vec4(texture(A, t).rgb, 1.); }`;
/** 文字：字形预先写在一张大图里，按位置贴上；四周的白边由显卡向外扩出来，不用逐字描边 */
const TXT_V = HEAD + PLACE + `layout(location=0) in vec4 q; layout(location=1) in vec4 u; layout(location=2) in vec4 f; layout(location=3) in vec4 e; out vec2 t; flat out vec2 k; flat out vec4 cf, ce, bx; void main() { vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1); bx = vec4(u.xy + .5, u.xy + q.zw - .5) / ${AT}.; t = (u.xy + c * q.zw) / ${AT}.; k = u.zw; cf = f; ce = e; gl_Position = at(q.xy + c * q.zw); }`;
const TXT_F = HEAD + `uniform sampler2D A; in vec2 t; flat in vec2 k; flat in vec4 cf, ce, bx; out vec4 o; /* 描白边时只在自己那一格里取，不沾到隔壁一行的字 */ float g(vec2 v) { vec2 p = t + v * k.x / ${AT}.; return all(greaterThanEqual(p, bx.xy)) && all(lessThanEqual(p, bx.zw)) ? texture(A, p).r : 0.; }
void main() { float a = texture(A, t).r, h = a; if (k.x > 0.) { h = max(h, max(max(g(vec2(1., 0.)), g(vec2(-1., 0.))), max(g(vec2(0., 1.)), g(vec2(0., -1.))))); h = max(h, max(max(g(vec2(.866, .5)), g(vec2(-.866, .5))), max(g(vec2(.866, -.5)), g(vec2(-.866, -.5))))); h = max(h, max(max(g(vec2(.5, .866)), g(vec2(-.5, .866))), max(g(vec2(.5, -.866)), g(vec2(-.5, -.866))))); h = max(h, max(max(g(vec2(.4, .4)), g(vec2(-.4, .4))), max(g(vec2(.4, -.4)), g(vec2(-.4, -.4))))); h = min(1., h * 1.7); } vec4 H = vec4(ce.rgb, 1.) * ce.a * h, F = vec4(cf.rgb, 1.) * cf.a * a; o = (F + H * (1. - F.a)) * k.y; }`;
const CPY_F = HEAD + `uniform sampler2D A; uniform float a; out vec4 o; void main() { o = vec4(texelFetch(A, ivec2(gl_FragCoord.xy), 0).rgb, a); }`;

/** 合成 */
const MIX_F = HEAD + TABLE + `uniform sampler2D I, C, L1, L2, B, G, S, H; uniform vec2 Z; uniform vec4 V; uniform float d, R, RB; uniform ivec4 M; out vec4 o;
uniform vec4 cT, cN, cM, cU, cF, cW, cR, cS, DM, w1, w2, bd, gw, E0, E1, ht; uniform float A, sh;
const vec3 LAND = vec3(.9529412, .9490196, .9254902);
float box(float s, float h) { return clamp(min(s + h, .5) - max(s - h, -.5), 0., 1.); }
int idAt(ivec2 q) { vec2 v = abs(texelFetch(I, clamp(q, ivec2(0), ivec2(Z) - 1), 0).rg); return int(v.x + .5) + int(v.y + .5) * 32; }
vec3 soft(vec3 b, vec3 s, float a) { vec3 q = mix(sqrt(b), ((16. * b - 12.) * b + 4.) * b, step(b, vec3(.25))), r = mix(b + (2. * s - 1.) * (q - b), b - (1. - 2. * s) * b * (1. - b), step(s, vec3(.5))); return mix(b, r, a); }
vec2 p, w; vec3 sea, gnd, hill; vec4 dl; vec3 db; float dc, dh;
/** 疆域内缘由浓到淡：多道描边叠出的渐变 */
float lay(float s, float h, float v, float q) { return 1. - v * clamp((h - s) / q + .5, 0., 1.); }
float glow(float s) { s /= gw.x; float a = lay(s, 10.5, .1, 3.) * lay(s, 8., .12, 2.6) * lay(s, 5.75, .16, 2.2) * lay(s, 3.5, .8, 1. / (d * gw.x)); if (gw.y < .5) a *= lay(s, 20., .06, 4.) * lay(s, 16.5, .07, 3.6) * lay(s, 13.5, .08, 3.2); return 1. - a; }
/** 某州之地在此点的颜色：其主为 k，s 为取今色（零）还是旧色（二） */
vec3 land(int j, int k, int s, vec4 r) {
  vec3 c = LAND; if (M.x == 1) c = gnd; else if (M.x == 2) c = row(j, 4).rgb; else { if (M.z > 0 && r.z > 0.) c = mix(c, vec3(.1450980, .2705882, .5529412), .36); if (r.w > 0.) { vec4 n = texelFetch(C, ivec2(int(r.w), 4), 0); c = mix(LAND, n.rgb, (n.a > .5 ? .56 : .24) * A); if (n.a > .5 && bd.w > 0.) c = mix(c, n.rgb, bd.w * box(db.y, bd.y)); } }
  if (k == 0) { c = mix(c, cF.rgb, cF.a * box(dl.w, w1.w)); c = mix(c, cU.rgb, cU.a * box(dl.z, w2.x)); if (cW.a > 0.) c = mix(c, cW.rgb, cW.a * box(dl.y, w2.y)); c = mix(c, cN.rgb, cN.a * box(dl.y, w1.y)); c = mix(c, vec3(.0470588, .0862745, .2588235), 1. - (1. - .15 * box(db.x, 4.5 * d)) * (1. - .15 * box(db.x, 2.5 * d))); }
  else { vec4 f = texelFetch(C, ivec2(k, s), 0), e = texelFetch(C, ivec2(k, s + 1), 0); c = mix(c, f.rgb, f.a); c = mix(c, e.rgb, e.a * (M.x == 0 ? box(db.x, bd.x) : glow(db.x / d))); int q = int(row(j, 2).w) & 3; if (s == 0 ? (q & 1) == 1 : q >= 2) { float h = mod(w.x + w.y, bd.z); h = min(h, bd.z - h) * V.x * .70710678; c = mix(c, vec3(1.), .55 * box(h, 1.1 * d)); } c = mix(c, cM.rgb, cM.a * box(dl.z, w1.z)); }
  return mix(c, cT.rgb, cT.a * box(dl.x, w1.x));
}
/** 某州（零为海）在此点的颜色，连同正在推进的前锋 */
vec3 shade(int j) {
  if (j == 0) { vec3 c = sea; vec2 q = vec2(w.x, w.y - gw.w); q = abs(fract(q / gw.z + .5) - .5) * gw.z * V.x; c = mix(c, vec3(.8392157, .8862745, 1.), .07 * max(box(q.x, .4 * d), box(q.y, .4 * d))); float s = db.z / d; return M.x == 1 ? c : mix(c, vec3(.7686275, .8313725, .9803922), .045 * smoothstep(6.4, 4., s) + .19 * smoothstep(4.6, .4, s)); }
  vec4 r = row(j, 0); float e = 1., f = 1e4; if (moving(j)) f = front(j, w, V.x, e); bool n = f > 0.; vec3 c = land(j, int(n ? r.x : r.y), n ? 0 : 2, r); if (abs(f) < .5) c = mix(c, land(j, int(n ? r.y : r.x), n ? 2 : 0, r), .5 - abs(f));
  if (abs(f) < 8. * d) { float a = abs(f), q = 1. - e * .5; if (r.x > 0.) c = mix(c, mix(texelFetch(C, ivec2(int(r.x), 0), 0).rgb, vec3(1.), .45), .34 * q * box(a, 6.5 * d)); c = mix(c, vec3(1.), .8 * q * box(a, 1.8 * d)); c = mix(c, vec3(.0549020, .0784314, .1882353), .9 * box(a, .75 * d)); }
  if (sh > 0.) c = soft(c, hill, sh); if (DM.a > 0. && r.z == 0.) c = mix(c, DM.rgb, DM.a); if ((int(row(j, 2).w) & 4) == 4) c = mix(c, vec3(1.), ht.x); return c;
}
void main() {
  ivec2 q = ivec2(gl_FragCoord.xy); p = vec2(gl_FragCoord.x, Z.y - gl_FragCoord.y); w = (p - V.yz) / V.x; vec2 uv = w / vec2(WX, ${WY.toFixed(3)}); sea = texture(S, uv).rgb; hill = sh > 0. ? vec3(texture(H, uv).r) : vec3(.5); gnd = M.x == 1 ? texelFetch(G, q, 0).rgb : LAND;
  vec4 a = texelFetch(L1, q, 0), b = texelFetch(L2, q, 0); dl = (1. - a) * R; dc = (1. - b.x) * R; dh = (1. - b.w) * R; db = (1. - texture(B, gl_FragCoord.xy / Z).xyz) * RB; float da = (1. - b.y) * R; int j = idAt(q); vec3 c = shade(j);
  if (da < .5) { int m = idAt(q + ivec2(1, 0)); if (m == j) m = idAt(q - ivec2(1, 0)); if (m == j) m = idAt(q + ivec2(0, 1)); if (m == j) m = idAt(q - ivec2(0, 1)); if (m != j) c = mix(c, shade(m), .5 - da); }
  c = mix(c, cR.rgb, cR.a * b.z); c = mix(c, cS.rgb, cS.a * box(dc, w2.z)); if (b.w > 0.) { c = mix(c, vec3(.0470588, .0784314, .2196078), .75 * box(dh, ht.y)); c = mix(c, vec3(1.), box(dh, ht.z)); }
  float t = (p.y - V.z) / E0.a, u = (V.z + ${WY.toFixed(3)} * V.x - p.y) / E1.a; c = mix(c, E0.rgb, t < 0. ? 1. : t < .18 ? 1. - t / .18 * .08 : t < 1. ? .92 * (1. - t) / .82 : 0.); c = mix(c, E1.rgb, u < 0. ? 1. : u < .18 ? 1. - u / .18 * .08 : u < 1. ? .92 * (1. - u) / .82 : 0.);
  o = vec4(c, 1.);
}`;
const PROG = { id: [ID_V, ID_F], line: [LINE_V, LINE_F], band: [LINE_V, BAND_F], riv: [RIV_V, RIV_F], str: [STR_V, STR_F], til: [TIL_V, TIL_F], txt: [TXT_V, TXT_F], cpy: [FULL, CPY_F], mix: [FULL, MIX_F] };

// —— 图形：一段界线一条记录，按所在方格排好，画时只取看得见的几格 ——
function segs(g, A = W.arcs, Z = []) {
  const P = i => W.p[i] || W.p[Z[i - W.p.length].p];
  const cell = Array.from({ length: GX * GY }, () => []), cells = []; let n = 0, i = 0; for (const a of A) { const b = a.box, cx = clamp(Math.floor((b[0] + b[2]) / 2 / WX * GX), 0, GX - 1), cy = clamp(Math.floor((b[1] + b[3]) / 2 / WY * GY), 0, GY - 1); cell[cy * GX + cx].push(a); n += line(a, g).length / 2 - 1; }
  const buf = new ArrayBuffer(n * 20), F = new Float32Array(buf), U = new Uint16Array(buf); for (const L of cell) { if (!L.length) continue; const at = i, b = [1e9, 1e9, -1e9, -1e9], f = [1e9, 1e9, -1e9, -1e9]; for (const a of L) { const p = line(a, g), l = a.l + 1, r = a.r + 1; for (let j = 0; j + 3 < p.length; j += 2, i++) { const o = i * 5, q = i * 10 + 8; F[o] = p[j]; F[o + 1] = p[j + 1]; F[o + 2] = p[j + 2]; F[o + 3] = p[j + 3]; U[q] = l; U[q + 1] = r; } grow(b, a.box); if (a.l >= 0) grow(f, P(a.l).box); if (a.r >= 0) grow(f, P(a.r).box); } cells.push({ at, n: i - at, b, f }); }
  return { buf, n: i, cells };
}
function rivers(g) { let n = 0, i = 0; for (const r of W.rivers) n += line(r, g).length / 2 - 1; const F = new Float32Array(n * 5); for (const r of W.rivers) { const p = line(r, g); for (let j = 0; j + 3 < p.length; j += 2, i++) F.set([p[j], p[j + 1], p[j + 2], p[j + 3], r.g], i * 5); } return { buf: F.buffer, n }; }
/** 若干折线化作可断续描画的线段：[x0,y0,x1,y1,此前已走多远] */
export function dashes(lines) { const o = []; for (const p of lines) { let s = 0; for (let j = 0; j + 3 < p.length; j += 2) { o.push(p[j], p[j + 1], p[j + 2], p[j + 3], s); s += Math.hypot(p[j + 2] - p[j], p[j + 3] - p[j + 1]); } } return new Float32Array(o); }

class MapGL {
  constructor(cv, gl) {
    this.cv = cv; this.gl = gl; this.ready = false; this.wait = new Set(); this.own = null; this.dead = false; this.mw = new Map(); this.sc = null;
    // 显卡断开：等它恢复；页面在前台等了 3 秒还没恢复，才改用老画法
    const arm = () => { clearTimeout(this.lt); if (!this.lost) return; if (document.hidden) document.addEventListener('visibilitychange', arm, { once: true }); else this.lt = setTimeout(() => this.quit(), 3000); };
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); if (this.dead) return; this.lost = true; this.ready = false; this.T = null; arm(); });
    cv.addEventListener('webglcontextrestored', () => { clearTimeout(this.lt); this.lost = false; if (this.dead) return; const o = this.own; this.own = null; if (o) this.wait.add(() => o.draw()); this.init(); }); this.init();
  }
  /** 显卡用不成了：告诉正在用的地图改回老画法 */
  quit() { if (this.dead) return; this.dead = true; this.ready = false; for (const f of [...this.wait]) f(); this.wait.clear(); this.own?.nogl?.(); }
  init() {
    const gl = this.gl; this.T = null; this.geo = []; this.riv = []; this.img = new Map(); this.buf = new Map(); this.P = {}; this.sp = new Map(); this.tx = []; this.shelf = null; this.todo = []; this.atl = this.tb = this.nul = this.bsk = null; this.busy = false;
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return this.quit(); const par = gl.getExtension('KHR_parallel_shader_compile'), made = [];
    for (const k in PROG) { const p = gl.createProgram(), S = PROG[k].map((src, i) => { const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s; }); gl.linkProgram(p); made.push([k, p, S]); }
    const done = () => { if (gl.isContextLost()) return; for (const [k, p, S] of made) { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('地图着色程序未成，改用二维画法', k, gl.getProgramInfoLog(p), ...S.map(s => gl.getShaderInfoLog(s))); return this.quit(); } const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = [gl.getUniformLocation(p, a.name), a.type]; } this.P[k] = { p, u }; S.forEach(s => gl.deleteShader(s)); }
      this.vao = gl.createVertexArray(); this.tab = this.tex(gl.RGBA32F, NP, ROWS, gl.NEAREST); this.pal = this.tex(gl.RGBA8, PAL, 5, gl.NEAREST); this.ready = true; this.fresh = 1; const L = [...this.wait]; this.wait.clear(); for (const f of L) f(); };
    const poll = () => { if (made.every(([, p]) => gl.getProgramParameter(p, par.COMPLETION_STATUS_KHR))) done(); else setTimeout(poll, 12); }; if (par) setTimeout(poll, 8); else setTimeout(done, 0);
  }
  tex(f, w, h, flt, wrap = this.gl.CLAMP_TO_EDGE, mips = 1) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, mips, f, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips > 1 ? gl.LINEAR_MIPMAP_LINEAR : flt); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, flt); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
  /** 一张可画的底稿 */
  target(w, h, ...fs) { const gl = this.gl, t = fs.map(([f, l]) => this.tex(f, w, h, l)), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); t.forEach((x, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0)); gl.drawBuffers(t.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; return { fb, t, w, h, ok }; }
  drop(q) { if (!q) return; const gl = this.gl; for (const t of q.t) gl.deleteTexture(t); gl.deleteFramebuffer(q.fb); }
  /** 按画布大小备好底稿；bs 为缘距图缩小的倍数 */
  targets(w, h, bs, land) {
    const gl = this.gl; let T = this.T; if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; } if (!T || T.w !== w || T.h !== h) { this.free(); this.T = T = { w, h }; T.id = this.target(w, h, [gl.RG16F, gl.NEAREST]); T.ln = this.target(w, h, [gl.RGBA8, gl.NEAREST], [gl.RGBA8, gl.NEAREST]); if (!T.id.ok || !T.ln.ok) { this.quit(); return null; } }
    const bw = Math.ceil(w / bs), bh = Math.ceil(h / bs); if (!T.bd || T.bd.w !== bw || T.bd.h !== bh) { this.drop(T.bd); T.bd = this.target(bw, bh, [gl.RGBA8, gl.LINEAR]); } if (land && !T.gd) T.gd = this.target(w, h, [gl.RGBA8, gl.NEAREST]); else if (!land && T.gd) { this.drop(T.gd); T.gd = null; } return T;
  }
  free() { const T = this.T; if (!T) return; for (const k of ['id', 'ln', 'bd', 'gd', 'old']) this.drop(T[k]); this.T = null; }
  /** 这张地图离开了前台：过几秒还没有别的地图接手，就把大图放掉 */
  rest(o) { clearTimeout(this.zt); this.zt = setTimeout(() => { if (!this.own || this.own.hid) this.sleep(); }, 5000); }
  /** 没有地图在前台时，把占显存的大图都放掉 */
  sleep() { if (!this.ready) return; this.free(); for (const [k, o] of this.img) if (k.startsWith('g') && k !== 'ground' && o.t) { this.gl.deleteTexture(o.t); this.img.delete(k); } this.cv.width = this.cv.height = 1; }
  // —— 图片 ——
  /** 载入一张图并送进显卡；half 缩一半、mono 只留灰度。未到时返回 null，到了会叫地图重画 */
  pic(n, { mono = 0, wrap = 0, mip = 0, half = 0 } = {}) {
    const key = n + (half ? '/2' : ''); let o = this.img.get(key); if (!o) { this.img.set(key, o = { at: 0 }); const gl = this.gl, put = im => { if (this.gl.isContextLost() || this.img.get(key) !== o) return; o.im = im; this.own?.wake?.(); }; fetch(`img/${n}.webp`).then(r => { if (!r.ok) throw 0; return r.blob(); }).then(b => createImageBitmap(b, half ? { resizeWidth: 604, resizeHeight: 592, resizeQuality: 'high' } : undefined)).then(put).catch(() => { const im = new Image(); im.onload = () => put(im); im.src = `img/${n}.webp`; }); }
    if (o.im && !o.t && (!this.busy || mip)) { const gl = this.gl, im = o.im; o.w = im.width; o.h = im.height; this.busy = !mip; o.t = this.tex(mono ? gl.R8 : gl.RGBA8, o.w, o.h, gl.LINEAR, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE, mip ? 1 + Math.floor(Math.log2(Math.max(o.w, o.h))) : 1); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, mono ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, im); if (mip) gl.generateMipmap(gl.TEXTURE_2D); im.close?.(); o.im = null; } o.at = this.now; return o.t ? o : null;
  }
  // —— 小工具 ——
  use(k, U) { const gl = this.gl, { p, u } = this.P[k]; gl.useProgram(p); let n = 0; for (const a in U) { const q = u[a], v = U[a]; if (!q) continue; const [l, t] = q; if (t === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(l, n++); } else if (t === gl.FLOAT) gl.uniform1f(l, v); else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (t === gl.FLOAT_VEC4) gl.uniform4fv(l, v); else if (t === gl.INT_VEC4) gl.uniform4iv(l, v); else if (t === gl.INT) gl.uniform1i(l, v); } }
  set(k, a, v) { const gl = this.gl, q = this.P[k].u[a]; if (q) q[1] === gl.FLOAT ? gl.uniform1f(q[0], v) : gl.uniform4fv(q[0], v); }
  vbo(key, make) { let b = this.buf.get(key); if (!b) { const gl = this.gl, d = make(); b = { n: d.n, cells: d.cells, b: gl.createBuffer() }; gl.bindBuffer(gl.ARRAY_BUFFER, b.b); gl.bufferData(gl.ARRAY_BUFFER, d.buf, gl.STATIC_DRAW); this.buf.set(key, b); } return b; }
  /** 东西相连：看得见的各份逐一画过 */
  copies(v, f) { const S = WX * v.k; for (let n = -1; n <= 2; n++) { const X = v.x + n * S; if (X > v.w || X + S + 230 * v.k < 0) continue; f(n * WX, X); } }
  /** 看得见的格子，相邻的并作一段画 */
  spans(v, X, cells, key, m) { const o = [], k = v.k; let a = -1, n = 0; for (const c of cells) { const b = c[key], on = b[0] * k + X < v.w + m && b[2] * k + X > -m && b[1] * k + v.y < v.h + m && b[3] * k + v.y > -m; if (on && a >= 0 && a + n === c.at) n += c.n; else { if (a >= 0) o.push([a, n]); a = on ? c.at : -1; n = on ? c.n : 0; } if (!on && a < 0) n = 0; } if (a >= 0) o.push([a, n]); return o; }
  bind5(b, at, n1, type, norm) { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 20, at * 20); gl.vertexAttribDivisor(0, 1); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, n1, type, norm, 20, at * 20 + 16); gl.vertexAttribDivisor(1, 1); gl.disableVertexAttribArray(2); }
  /** 切开了州的战线：换一套界线，用完换回来 */
  setCut(c) { if (c === (this.cut || null)) return false; this.cut = c; for (const [k, b] of this.buf) if (k[0] === 'c') { this.gl.deleteBuffer(b.b); this.buf.delete(k); } this.fresh = 1; return true; }
  sv(g) { const c = this.cut; return c ? this.vbo('c' + g, () => segs(g, c.arcs, c.subs)) : this.vbo('s' + g, () => segs(g)); }
  table(a) { const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.tab); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NP, ROWS, gl.RGBA, gl.FLOAT, a); }
  colors(a) { const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.pal); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, PAL, 5, gl.RGBA, gl.UNSIGNED_BYTE, a); }
  // —— 一帧 ——
  /** v 视野 {k,x,y,w,h,d}；s 样式；geo 视野变了；ln 界线变了（易主或正在推进） */
  render(v, s, { geo, ln, T, now, keep }) {
    const gl = this.gl, w = Math.round(v.w * v.d), h = Math.round(v.h * v.d), K = v.k * v.d, bs = s.bs, Q = this.targets(w, h, bs, s.M[0] === 1); if (!Q) return; if (this.fresh || Q.fresh !== 1) { geo = true; Q.fresh = 1; this.fresh = 0; } if (this.bsk !== bs) { this.bsk = bs; ln = true; } if (s.M[0] === 1 && !Q.gk) geo = true; Q.gk = s.M[0] === 1; this.now = now; this.busy = false; gl.bindVertexArray(this.vao); gl.disable(gl.DITHER);
    if (geo) this.ids(v, Q, K); if (geo || ln) { this.lines(v, s, Q, K, T); this.bands(v, s, Q, K, T, bs); } if (s.M[0] === 1 && (geo || this.gnew)) this.ground(v, Q, K); this.blend(v, s, Q, K, T, null); this.over(v, s, Q, K);
    if (Q.old) { if (keep > 0) { gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); this.use('cpy', { A: Q.old.t[0], a: keep }); gl.drawArrays(gl.TRIANGLES, 0, 3); } else { this.drop(Q.old); Q.old = null; } }
  }
  ids(v, Q, K) {
    const gl = this.gl, g = level(K), b = this.sv(g); gl.bindFramebuffer(gl.FRAMEBUFFER, Q.id.fb); gl.viewport(0, 0, Q.w, Q.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE); this.use('id', { P: this.tab, Z: [Q.w, Q.h], T: 0 });
    this.copies(v, (off, X) => { this.set('id', 'V', [K, v.x * v.d, v.y * v.d, off]); for (const [a, n] of this.spans(v, X, b.cells, 'f', 2)) { this.bind5(b.b, a, 2, gl.UNSIGNED_SHORT, false); for (const s of [0, 1]) { this.set('id', 'side', s); gl.drawArraysInstanced(gl.TRIANGLES, 0, 3, n); } } });
  }
  lines(v, s, Q, K, T) {
    const gl = this.gl, g = level(K), b = this.sv(g), Z = [Q.w, Q.h]; gl.bindFramebuffer(gl.FRAMEBUFFER, Q.ln.fb); gl.viewport(0, 0, Q.w, Q.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE);
    this.use('line', { P: this.tab, T, Z, R: s.R, F: [s.M[1], s.fine, s.M[0] === 2 ? 1 : 0, 0] }); this.copies(v, (off, X) => { this.set('line', 'V', [K, v.x * v.d, v.y * v.d, off]); for (const [a, n] of this.spans(v, X, b.cells, 'b', 6)) { this.bind5(b.b, a, 2, gl.UNSIGNED_SHORT, false); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); } });
    if (v.k > .3) { const r = this.vbo('r' + g, () => rivers(g)); this.use('riv', { Z, Q: [Math.sqrt(v.k) * 1.15, v.d, v.k < .55 ? 2 : 0, 0] }); this.copies(v, off => { this.set('riv', 'V', [K, v.x * v.d, v.y * v.d, off]); this.bind5(r.b, 0, 1, gl.FLOAT, false); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, r.n); }); }
  }
  bands(v, s, Q, K, T, bs) {
    const gl = this.gl, g = level(K / bs), b = this.sv(g), B = Q.bd, q = 1 / bs; gl.bindFramebuffer(gl.FRAMEBUFFER, B.fb); gl.viewport(0, 0, B.w, B.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE);
    const Z = [Q.w * q, Q.h * q]; this.use('band', { P: this.tab, T, Z, R: s.RB * q, F: [s.bd[3] > 0 ? 1 : 0, 0, s.M[0] === 1 ? 0 : 1, 1] }); this.copies(v, (off, X) => { this.set('band', 'V', [K * q, v.x * v.d * q, v.y * v.d * q, off]); for (const [a, n] of this.spans(v, X, b.cells, 'b', 24)) { this.bind5(b.b, a, 2, gl.UNSIGNED_SHORT, false); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); } });
  }
  /** 地形底图：先铺全图小样，放大后换细图（稍大时用半幅的，再大用整幅的）；细图每块四边多出三格，拼缝不露线 */
  ground(v, Q, K) {
    const gl = this.gl, lo = this.pic('ground', { wrap: 1, mip: 1 }), Z = [Q.w, Q.h], tw = WX / 6, th = 587.5; this.gnew = 0; gl.bindFramebuffer(gl.FRAMEBUFFER, Q.gd.fb); gl.viewport(0, 0, Q.w, Q.h); gl.disable(gl.BLEND); gl.clearColor(.62, .7, .55, 1); gl.clear(gl.COLOR_BUFFER_BIT); const put = (t, q, u) => { this.use('til', { A: t, Z, q, u }); this.copies(v, (off, X) => { if (q[0] * v.k + X > v.w || (q[0] + q[2]) * v.k + X < 0) return; this.set('til', 'V', [K, v.x * v.d, v.y * v.d, off]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }); };
    if (lo) put(lo.t, [0, 0, WX + 140, WY], [0, 0, (WX + 140) / WX, 1]); if (K < .8) return; const half = K < 1.4; for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { let on = false; this.copies(v, (off, X) => { if (i * tw * v.k + X < v.w && (i + 1) * tw * v.k + X > 0 && j * th * v.k + v.y < v.h && (j + 1) * th * v.k + v.y > 0) on = true; }); if (!on) continue; const n = `g${i}${j}`; let t = this.pic(n, { half }); if (!t) { if (this.img.get(n + (half ? '/2' : ''))?.im) this.gnew = 1; const o = this.img.get(n + (half ? '' : '/2')); if (o?.t) t = o; else continue; } const H = t.h * (t.w === 604 ? 2 : 1), m = t.w === 604 ? 1208 : t.w, r = j < 2 ? 1177 : H - 4; put(t.t, [i * tw - .5, j * th - .5, tw + 1, r / 2], [3 / m, 3 / H, 1202 / m, r / H]); }
    if (this.img.size > 24) { const L = [...this.img].filter(([k, o]) => /^g\d\d/.test(k) && o.t).sort((a, b) => a[1].at - b[1].at); while (L.length > 20) { const [k, o] = L.shift(); if (o.at === this.now) break; gl.deleteTexture(o.t); this.img.delete(k); } } if (this.gnew) this.own?.wake?.();
  }
  blend(v, s, Q, K, T, to) {
    const gl = this.gl, sea = this.pic(s.sea, { wrap: 1, mip: 1 }), hill = s.sh > 0 ? this.pic('shade', { wrap: 1, mip: 1, mono: 1 }) : null; gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fb : null); gl.viewport(0, 0, Q.w, Q.h); gl.disable(gl.BLEND); const nul = this.nul ||= (() => { const t = this.tex(gl.RGBA8, 1, 1, gl.NEAREST); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([37, 69, 141, 255])); return t; })();
    this.use('mix', { P: this.tab, C: this.pal, I: Q.id.t[0], L1: Q.ln.t[0], L2: Q.ln.t[1], B: Q.bd.t[0], G: Q.gd ? Q.gd.t[0] : nul, S: sea ? sea.t : nul, H: hill ? hill.t : nul, T, Z: [Q.w, Q.h], V: [K, v.x * v.d, v.y * v.d, 0], d: v.d, ...s, sh: hill ? s.sh : 0 }); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  /** 直接描在成图上的线：[{key, seg, h 半宽, col, dash:[实,空]}…]，尺寸都用设备像素 */
  over(v, s, Q, K) {
    if (!s.over.length) return; const gl = this.gl; gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); for (const o of s.over) { const b = this.keep(o.key, o.seg); if (!b.n) continue; this.use('str', { Z: [Q.w, Q.h], h: o.h, col: o.col, D: o.dash || [0, 0] }); this.copies(v, off => { this.set('str', 'V', [K, v.x * v.d, v.y * v.d, off]); this.bind5(b.b, 0, 1, gl.FLOAT, false); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, b.n); }); }
  }
  keep(key, seg) { const gl = this.gl; let b = this.buf.get(key); if (!b || b.seg !== seg) { if (!b) this.buf.set(key, b = { b: gl.createBuffer() }); b.seg = seg; b.n = seg.length / 5; gl.bindBuffer(gl.ARRAY_BUFFER, b.b); gl.bufferData(gl.ARRAY_BUFFER, seg, gl.STATIC_DRAW); } return b; }
  /** 换模式、换年代之前先留一张旧图，好让新旧慢慢交替 */
  snap(v, s, T) { const Q = this.T; if (!this.ready || !Q || !v || Q.fresh !== 1) return false; const gl = this.gl; gl.bindVertexArray(this.vao); if (!Q.old) Q.old = this.target(Q.w, Q.h, [gl.RGBA8, gl.NEAREST]); this.blend(v, s, Q, v.k * v.d, T, Q.old); return true; }
  // —— 文字 ——
  ctx() { if (!this.sc) { const c = this.sc = document.createElement('canvas'); c.width = c.height = SCR; this.c2 = c.getContext('2d', { willReadFrequently: true }); } return this.c2; }
  /** 字宽：汉字一字一格，其余的字符逐个量过便记住 */
  width(f, t) { t = window.I18N ? I18N.t(t) : t; const fs = +/([\d.]+)px/.exec(f)[1]; let w = 0; for (const q of t) { const n = q.codePointAt(0); if (n >= 0x3000) { w += fs; continue; } const k = f + q; let v = this.mw.get(k); if (v == null) { const c = this.ctx(); if (this.cf !== f) c.font = this.cf = f; this.mw.set(k, v = c.measureText(q).width); } w += v; } return w; }
  /** 字体刚到：凡是当时还没有字形就写下的，重写 */
  fonts() { this.mw.clear(); for (const [k, o] of this.sp) if (!o.ok) this.sp.delete(k); }
  /** 某处字的图块；这一帧新写的已经够多就先欠着，返回 null，下一帧再写，免得一下子写上百个字卡住 */
  sprite(t, f, lw, d) {
    t = window.I18N ? I18N.t(t) : t;
    const key = `${f}|${d}|${t}`; let o = this.sp.get(key); if (o) return o; if (this.todo.length >= (this.lot ||= 16)) return null; const fs = +/([\d.]+)px/.exec(f)[1], w = Math.min(SCR, Math.ceil((this.width(f, t) + 7) * d)), h = Math.ceil((fs * 1.36 + 5) * d), A = this.shelf ||= { x: 0, y: 0, h: 0 };
    if (A.x + w > AT) { A.x = 0; A.y += A.h; A.h = 0; } if (A.y + h > AT) { this.sp.clear(); this.todo = []; this.shelf = null; this.over2 = 1; return null; } o = { x: A.x, y: A.y, w, h, ok: true }; A.x += w; A.h = Math.max(A.h, h); this.sp.set(key, o); this.todo.push([o, t, f, d]); return o;
  }
  /** 新字一并写在草稿上，再逐个送进大图；写得快就多写几个，慢就少写 */
  flush() {
    const L = this.todo; if (!L.length) return; this.todo = []; const gl = this.gl, c = this.ctx(), t0 = performance.now(), fr = new Map(); this.atl ||= this.tex(gl.R8, AT, AT, gl.LINEAR); for (const [, t, f] of L) fr.set(f, (fr.get(f) || '') + t); for (const [f, t] of fr) { let ok = true; try { ok = document.fonts.check(f, t); } catch { /* 查不了便当已到 */ } if (!ok) for (const q of L) if (q[2] === f) q[0].ok = false; }
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, SCR, SCR); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#1b2750'; const got = []; let x = 0, y = 0, hh = 0; for (const [o, t, f, d] of L) { if (x + o.w > SCR) { x = 0; y += hh; hh = 0; } if (y + o.h > SCR) { o.ok = false; continue; } c.setTransform(d, 0, 0, d, x + o.w / 2, y + o.h / 2); if (this.cf !== f) c.font = this.cf = f; c.fillText(t, 0, 0); got.push([o, x, y]); x += o.w; hh = Math.max(hh, o.h); }
    const H = Math.min(SCR, y + hh), im = new Uint32Array(c.getImageData(0, 0, SCR, H).data.buffer), a = new Uint8Array(im.length); for (let i = 0; i < a.length; i++) a[i] = im[i] >>> 24; gl.bindTexture(gl.TEXTURE_2D, this.atl); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, SCR); for (const [o, sx, sy] of got) { gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, sx); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, sy); gl.texSubImage2D(gl.TEXTURE_2D, 0, o.x, o.y, o.w, o.h, gl.RED, gl.UNSIGNED_BYTE, a); } gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    const ms = performance.now() - t0; this.lot = clamp(Math.round(L.length * clamp(2.6 / Math.max(.3, ms), .4, 1.6)), 6, 64);
  }
  /** 颜色字串化作四字节数，记下来 */
  tint(s) { let v = (this.cc ||= new Map()).get(s); if (v == null) { const m = s[0] === '#' ? [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)).concat(1) : (s.match(/[\d.]+/g) || [0, 0, 0, 0]).map(Number); v = (m[0] | m[1] << 8 | m[2] << 16 | Math.round((m[3] ?? 1) * 255) << 24) >>> 0; this.cc.set(s, v); } return v; }
  /** 把字贴上：L 为 [图块, 中心 x, 中心 y, 浓淡, 字色, 边色, 边宽]（设备像素） */
  text(L, still) {
    this.flush(); const n = L.length; if (!n || !this.atl || !this.T) return; const gl = this.gl; if (!this.ta || this.ta.length < n * 10) { this.ta = new Float32Array(Math.max(n, 256) * 10); this.tu = new Uint32Array(this.ta.buffer); } const a = this.ta, u = this.tu; for (let i = 0; i < n; i++) { const [o, x, y, al, c, e, lw] = L[i], k = i * 10; let X = x - o.w / 2, Y = y - o.h / 2; if (still) { X = Math.round(X); Y = Math.round(Y); } a[k] = X; a[k + 1] = Y; a[k + 2] = o.w; a[k + 3] = o.h; a[k + 4] = o.x; a[k + 5] = o.y; a[k + 6] = lw / 2 + (lw ? .2 : 0); a[k + 7] = al; u[k + 8] = this.tint(c); u[k + 9] = lw ? this.tint(e) : 0; }
    gl.bindVertexArray(this.vao); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.T.w, this.T.h); this.tb ||= gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.tb); gl.bufferData(gl.ARRAY_BUFFER, a.subarray(0, n * 10), gl.DYNAMIC_DRAW); [[0, 4, gl.FLOAT, false, 0], [1, 4, gl.FLOAT, false, 16], [2, 4, gl.UNSIGNED_BYTE, true, 32], [3, 4, gl.UNSIGNED_BYTE, true, 36]].forEach(([l, c, t, m, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, c, t, m, 40, o); gl.vertexAttribDivisor(l, 1); });
    gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this.use('txt', { A: this.atl, Z: [this.T.w, this.T.h] }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.disableVertexAttribArray(3);
  }
}
let one; /** 全站共用的一块显卡画布；不支持则为 null */
export function glmap() {
  if (one !== undefined) return one?.dead ? null : one; one = null; try { if (/[?&]gl=0/.test(location.search)) return null; const cv = document.createElement('canvas'), gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true }); if (!gl || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 4096 || gl.getParameter(gl.MAX_DRAW_BUFFERS) < 2) return null; cv.setAttribute('aria-hidden', 'true'); one = new MapGL(cv, gl); } catch (e) { console.warn('改用二维画法', e); one = null; } return one?.dead ? null : one;
}
