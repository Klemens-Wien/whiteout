/**
 * Prepared snow, vG = (metres across, metres along, bank 0..1, classic tracks 0..1).
 * nL is the slope in trail coordinates, nT the slope from textures that lie flat on the world.
 */
export const GROOMED_PARS = /* glsl */ `
varying vec4 vG; varying vec3 vWp; uniform sampler2D tSnow, tPrints; uniform float uK, uHS, uBeat, uHalf, uFresh, uStop; vec2 nL, nT;
float h1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
float line(float x, float at, float w) { float aa = max(fwidth(x), 0.004); return smoothstep(w * 0.5 + aa, w * 0.5 - aa * 0.2, abs(x - at)); }
/** Ribs of the tiller: round crests, narrow valleys. x = slope, y = height 0..1. */
vec2 ribs(float x, float width) { float p = x / width * 3.14159265, s = sin(p); return vec2(cos(p) * sign(s), abs(s)); }
/** Edges of everybody who skated here before: x = groove, y = thrown-up rim, z = side of the groove wall. */
vec3 skateMarks(vec2 p, float half_) {
  float aw = max(fwidth(p.x), 0.004) + fwidth(p.y) * 0.24, fade = 1.0 - smoothstep(0.06, 0.26, aw); vec3 r = vec3(0.0); if (fade < 0.01) return r;
  for (int i = 0; i < 8; i++) {
    float k = float(i), sg = i < 4 ? 1.0 : -1.0, L = 5.2 + k * 0.43, q = p.y / L + k * 0.37, c = floor(q), f = fract(q), e = h1(c * 1.7 + k * 13.1); if (e > 0.86) continue;
    float x0 = (h1(c + k * 7.7) - 0.5) * (half_ * 2.0 - 3.4), slope = 0.19 + 0.12 * h1(c * 3.1 + k), xl = x0 + sg * (0.12 + slope * f * L * 0.8), d = p.x - xl;
    float on = smoothstep(0.0, 0.05, f) * smoothstep(0.82, 0.7, f) * step(abs(xl), half_ - 0.3), w = 0.032, g = smoothstep(w + aw, max(w - aw, 0.0), abs(d)) * min(1.0, w * 2.6 / aw);
    r.x = max(r.x, g * on); r.y = max(r.y, smoothstep(0.05 + aw, 0.0, abs(d - sg * 0.085)) * on * min(1.0, 0.09 / aw)); r.z += g * on * sign(d);
  }
  return r * fade;
}`
/** Pairs of ski tracks from the landings into the out-run, where they swing aside: x = groove, y = side of its wall, z = loose snow of the braking arc. */
export const LANDED = /* glsl */ `
vec3 landed(vec2 p) {
  float aw = max(fwidth(p.x), 0.004) + fwidth(p.y) * 0.1, fade = 1.0 - smoothstep(0.05, 0.22, aw); vec3 r = vec3(0.0); if (p.y < uK * 0.66 || p.y > uStop + 13.0) return r;
  for (int i = 0; i < 11; i++) {
    float k = float(i), sg = h1(k + 3.3) > 0.5 ? 1.0 : -1.0, y0 = mix(uK * 0.72, uHS * 1.02, h1(k * 2.7 + 0.4)), turn = uStop - 30.0 * h1(k + 9.1), over = max(0.0, p.y - turn);
    float xl = (h1(k * 5.1) - 0.5) * uHalf * 0.8 + sin(p.y * 0.045 + k * 2.1) * 0.35 + sg * over * over * 0.022, slope = sg * over * 0.044, gap = mix(0.16, 0.42, smoothstep(6.0, 0.0, abs(p.y - y0 - 5.0))), d = (p.x - xl) / sqrt(1.0 + slope * slope);
    float on = smoothstep(y0, y0 + 0.5, p.y) * step(abs(xl), uHalf - 0.4), w = 0.055 + 0.16 * smoothstep(6.0, 16.0, over), c = abs(d) - gap, g = smoothstep(w + aw, max(w - aw, 0.0), abs(c)) * min(1.0, w * 2.2 / aw) * on;
    r.x = max(r.x, g); r.y += g * sign(c) * sign(d) * smoothstep(0.2, 0.8, abs(c) / w); r.z = max(r.z, smoothstep(0.5 + aw, 0.0, abs(d - sg * (gap + 0.45))) * on * smoothstep(7.0, 16.0, over));
    r.x = max(r.x, 0.55 * on * smoothstep(1.7, 0.2, length(vec2(d * 1.6, p.y - y0 - 0.9))));
  }
  return r * vec3(fade, fade, 1.0);
}`
export const GROOMED_BASE = /* glsl */ `
  vec3 snowPos = vWp; float dist = length(vWp - cameraPosition), nf = 1.0 - smoothstep(12.0, 60.0, dist), kEdge = vG.z, on = 1.0 - kEdge; vec3 a = texture2D(tSnow, vWp.xz * 0.41).rgb, b = texture2D(tSnow, vWp.xz * 0.037).rgb;
  vec3 st1 = texture2D(tSnow, vec2(vG.x * 0.31, vG.y * 0.0021)).rgb, st2 = texture2D(tSnow, vec2(vG.x * 1.13 + 0.4, vG.y * 0.0067)).rgb; float snowMask = 1.0;
  float fw = fwidth(vG.x) + fwidth(vG.y) * 0.25, fine = 1.0 - smoothstep(0.016, 0.05, fw), broad = 1.0 - smoothstep(0.10, 0.34, fw);
  nT = (a.xy - 0.5) * 1.5 * nf + (b.xy - 0.5) * 1.2; nL = vec2(0.0);`
export const COURSE = /* glsl */ `
  float lane = vG.x / 3.6 + 20.0, seam = smoothstep(0.035, 0.0, abs(abs(fract(lane) - 0.5) - 0.485)), worn = smoothstep(0.50, 0.80, texture2D(tSnow, vec2(vG.y * 0.05, vG.x * 0.13)).b) * smoothstep(uHalf, uHalf * 0.3, abs(vG.x)), crisp = on * (1.0 - uFresh * 0.7) * (1.0 - worn * 0.85);
  vec2 rb = ribs(vG.x, 0.052), rw = ribs(vG.x + 0.11, 0.36);
  if (vG.w > 0.01) {
    float side = vG.x + uHalf + 0.98, cd = abs(abs(side) - 0.115), aw = max(fwidth(vG.x), 0.004), gr = smoothstep(0.042 + aw, 0.034 - aw, cd) * vG.w, wall = smoothstep(0.012, 0.036, cd) * gr;
    float far_ = 1.0 - smoothstep(0.03, 0.12, aw); crisp *= 1.0 - smoothstep(0.44, 0.34, abs(side)) * vG.w;
    nL.x += sign(abs(side) - 0.115) * sign(side) * wall * 1.5 * far_; nL.x -= (st2.x - 0.5) * 2.0 * gr; diffuseColor.rgb *= 1.0 - gr * mix(0.10, 0.26, far_) * (1.0 - wall * 0.4);
  }
  nL.x -= rb.x * 0.40 * fine * crisp + rw.x * 0.055 * broad * crisp; nL.x += ((st1.x - 0.5) * 2.2 + (st2.x - 0.5) * 1.6) * on;
  diffuseColor.rgb *= 1.0 - pow(1.0 - rb.y, 3.0) * 0.34 * fine * crisp - (1.0 - fine) * 0.055 * crisp - (1.0 - rw.y) * 0.03 * broad * crisp;
  diffuseColor.rgb *= 1.0 + ((st1.b - 0.5) * 0.10 + (st2.b - 0.5) * 0.09) * on - seam * 0.10 * on - 0.028 * step(0.5, fract(lane * 0.5)) * on - worn * 0.035 * on;
  nT += (a.yx - 0.5) * worn * 2.0 * nf + ((b.xy - 0.5) * 3.4 + (a.xy - 0.5) * 3.0 * nf) * kEdge; diffuseColor.rgb *= mix(1.0, 0.92 + 0.16 * a.b, kEdge * nf);
  { vec3 sm = skateMarks(vG.xy, uHalf) * on * (1.0 - uFresh * 0.6); diffuseColor.rgb *= 1.0 - sm.x * 0.24 + sm.y * 0.06; nL.x += sm.z * 0.7 - sm.y * 0.15; }`
export const HILL = /* glsl */ `
  vec2 rb = ribs(vG.x, 0.11), slip = ribs(vG.y + (b.b - 0.5) * 2.4 + abs(vG.x) * 0.16, 1.7); float run = smoothstep(uK * 0.45, uK * 0.8, vG.y), mid = smoothstep(uHalf, uHalf * 0.35, abs(vG.x));
  nL.x -= rb.x * 0.22 * fine * on * (1.0 - run * mid * 0.7); nL.y -= slip.x * 0.05 * on * run; nL.x += ((st1.x - 0.5) * 2.4 + (st2.x - 0.5) * (1.4 + 2.0 * run * mid)) * on;
  diffuseColor.rgb *= 1.0 - pow(1.0 - rb.y, 3.0) * 0.16 * fine * on + ((st1.b - 0.5) * 0.08 + (st2.b - 0.5) * (0.06 + 0.12 * run * mid)) * on - (1.0 - slip.y) * 0.03 * run;
  { vec3 tr = landed(vG.xy) * on; diffuseColor.rgb *= 1.0 - tr.x * 0.20 + tr.z * 0.05; nL.x += tr.y * 0.75; nT += (a.xy - 0.5) * 2.6 * tr.z * nf; }
  nT += ((b.xy - 0.5) * 2.8 + (a.xy - 0.5) * 2.4 * nf) * kEdge; diffuseColor.rgb *= mix(1.0, 0.90 + 0.2 * a.b, kEdge * nf);
  float tick = max(line(mod(vG.y + 5.0, 10.0), 5.0, 0.16) * step(uHalf - 2.4, abs(vG.x)), line(mod(vG.y + 2.5, 5.0), 2.5, 0.1) * step(uHalf - 1.1, abs(vG.x))) * step(uK * 0.55, vG.y) * step(vG.y, uHS + 12.0);
  float dye = 0.82 + 0.3 * (a.b - 0.5), kl = line(vG.y, uK, 0.42), hs = max(line(vG.y, uHS, 0.42), line(vG.y, uHS + 1.0, 0.16));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.14, 0.33), tick * on * dye); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.60, 0.03, 0.05), kl * on * dye); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.60, 0.03, 0.05), hs * on * dye);
  snowMask = 1.0 - max(max(tick, kl), hs) * on * 0.8;`
/** Turns trail slopes into world space with the direction of the trail at this pixel. */
export const GROOMED_NORMAL = /* glsl */ `#include <normal_fragment_maps>
{ vec2 dx = dFdx(vWp.xz), dy = dFdy(vWp.xz); vec4 q = vec4(dFdx(vG.xy), dFdy(vG.xy)); float det = q.x * q.w - q.z * q.y;
  vec2 ac = (dx * q.w - dy * q.y) * sign(det), al = (dy * q.x - dx * q.z) * sign(det); ac /= max(length(ac), 1e-6); al /= max(length(al), 1e-6);
  vec3 wN = normalize((vec4(normal, 0.0) * viewMatrix).xyz); vec2 sl = ac * nL.x + al * nL.y + vec2(nT.x, -nT.y); wN = normalize(wN + vec3(sl.x, 0.0, sl.y)); normal = normalize((viewMatrix * vec4(wN, 0.0)).xyz); }`
