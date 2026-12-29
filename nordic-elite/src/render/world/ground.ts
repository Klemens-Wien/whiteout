import * as THREE from 'three'
import { patchSnow } from './snow.ts'
import type { WorldTex } from './textures.ts'

const VARYINGS = 'varying vec3 vSurf; varying vec3 vWp; varying vec3 vWn;'
const PARS = /* glsl */ `
${VARYINGS} uniform sampler2D tSnow, tRock, tPrints; uniform vec3 uRock; vec2 nAdd; float kRock, kWood;
float hash3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
vec3 spruceRow(vec2 q, float seed) { float i = floor(q.x), r = hash3(vec3(i, seed, 3.0)), v = q.y + r * 7.0, k = floor(v), r2 = hash3(vec3(i, k, seed)), y = fract(v), w = 0.62 * (1.0 - y) + 0.06, d = (fract(q.x) - 0.5 - (r2 - 0.5) * 0.35) / w; return vec3(smoothstep(1.1, 0.75, abs(d)) * (0.3 + 0.7 * y), r2 * (0.35 + 0.65 * y), clamp(d, -1.0, 1.0)); }
/** x = lit crown over dark gaps, y = snow on it, z = slope to the side. p in metres: across the slope and up. Two rows stand in each other's gaps. */
vec3 spruces(vec2 p) { vec2 q = p / vec2(5.0, 8.5); vec3 one = spruceRow(q, 1.0), two = spruceRow(q + vec2(0.5, 0.37), 5.0); return one.x > two.x ? one : two; }`
/** surf.x = forest density, surf.y = next to people and machines, surf.z = distance to the venue. */
const SURFACE = /* glsl */ `
  vec3 snowPos = vWp; float dist = length(vWp - cameraPosition), nf = 1.0 - smoothstep(14.0, 70.0, dist), mf = 1.0 - smoothstep(160.0, 700.0, dist), ff = 1.0 - smoothstep(600.0, 2600.0, dist); vec3 wn = normalize(vWn);
  vec3 a = texture2D(tSnow, vWp.xz * 0.37).rgb, a2 = texture2D(tSnow, vWp.zx * 1.31 + 0.2).rgb, b = texture2D(tSnow, vWp.xz * 0.043 + 0.3).rgb, big = texture2D(tSnow, vWp.zx * 0.0061 + 0.7).rgb;
  float wild = 1.0 - vSurf.y * 0.8;
  nAdd = ((a.xy - 0.5) * 2.6 + (a2.xy - 0.5) * 1.3) * nf + (b.xy - 0.5) * 1.5 * mf * wild + (big.xy - 0.5) * 1.7 * ff;
  vec3 pr = texture2D(tPrints, vWp.xz * 0.25).rgb; float walked = smoothstep(0.42, 0.95, vSurf.y + (b.b - 0.5) * 1.3 + (big.b - 0.5) * 0.9) * nf; nAdd += (pr.xy - 0.5) * 1.35 * walked;
  diffuseColor.rgb *= 1.0 - (0.62 - pr.b) * 0.24 * walked - (0.5 - a.b) * 0.10 * nf - (0.5 - big.b) * 0.12;
  float dirt = smoothstep(0.55, 1.0, vSurf.y + (big.b - 0.5) * 0.7) * smoothstep(0.42, 0.72, b.b * 0.6 + a2.b * 0.4) * (1.0 - smoothstep(60.0, 220.0, dist)); diffuseColor.rgb *= mix(vec3(1.0), vec3(0.80, 0.765, 0.71), dirt * 0.6);
  if (vSurf.x > 0.12 && nf > 0.02) { vec2 np = vWp.xz * 26.0, ni = floor(np), nq = fract(np) - 0.5; float nh = hash3(vec3(ni, 2.0)), na = nh * 57.0; nq = vec2(nq.x * cos(na) - nq.y * sin(na), nq.x * sin(na) + nq.y * cos(na)); float litter = step(1.0 - 0.10 * vSurf.x * smoothstep(0.42, 0.62, b.b), fract(nh * 91.7)) * smoothstep(0.42, 0.3, abs(nq.x)) * smoothstep(0.11, 0.05, abs(nq.y)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.12, 0.08), litter * 0.75 * nf); }`
const ROCK = /* glsl */ `
  vec2 tuv = abs(wn.x) > abs(wn.z) ? vWp.zy : vWp.xy, tuv2 = mat2(0.8, 0.6, -0.6, 0.8) * tuv; vec3 rk = texture2D(tRock, tuv * 0.021).rgb, rk2 = texture2D(tRock, tuv2 * vec2(0.0037, 0.0053)).rgb, rk3 = texture2D(tRock, tuv2 * 0.00107 + 0.4).rgb;
  float far_ = smoothstep(500.0, 1800.0, dist), rb = mix(rk.b, rk2.b, far_), steep = 1.0 - wn.y; kRock = smoothstep(0.30, 0.42, steep - vSurf.z * 0.14 + (rk2.b - 0.5) * 0.34 + (rk3.b - 0.5) * 0.26 + (rk.b - 0.5) * 0.12 * (1.0 - far_));
  vec3 rc = uRock * (0.22 + 1.0 * rb) * (0.55 + 0.8 * rk3.b); rc = mix(rc, vec3(0.86, 0.9, 0.95), smoothstep(0.58, 0.76, rb + (1.0 - steep) * 0.55 - 0.30) * 0.85);
  nAdd = mix(nAdd, (rk.xy - 0.5) * 2.0 * mf + (rk2.xy - 0.5) * 2.0 + (rk3.xy - 0.5) * 1.3, kRock);
  diffuseColor.rgb = mix(diffuseColor.rgb, rc, kRock);`
/** Forest beyond the planted trees: small spruces, upright as seen from a fixed point above the venue. Height lines would smear them into bands on gentle slopes. The trees grow with distance so that they never shrink into an even tone. */
const WOODS = /* glsl */ `
  vec3 eye_ = vWp - vec3(0.0, 140.0, 0.0); float rho_ = max(length(eye_.xz), 1.0); vec2 tan_ = vec2(eye_.z, eye_.x) / rho_, su_ = vec2(atan(eye_.x, eye_.z), eye_.y / rho_) * 1024.0;
  float px_ = length(fwidth(normalize(vWp - cameraPosition))) * dist / rho_ * 1024.0, lod_ = log2(max(1024.0 / rho_, max(px_ * 0.5, fwidth(eye_.y / rho_) * 460.0))), l0_ = floor(lod_), lt_ = smoothstep(0.15, 0.85, lod_ - l0_);
  vec3 t0_ = spruces(su_ / exp2(l0_)), t1_ = spruces(su_ / exp2(l0_ + 1.0)), tre = mix(t0_, t1_, lt_);
  float patch_ = texture2D(tSnow, vWp.xz * 0.0041).b * 0.6 + texture2D(tRock, vWp.zx * 0.0117 + 0.2).b * 0.4, edge_ = vSurf.x * 0.72 + (patch_ - 0.5) * 1.05 + 0.08 + (tre.y - 0.5) * 0.22, stand_ = 0.55 + 0.9 * smoothstep(0.3, 0.7, texture2D(tSnow, vWp.zx * 0.0023 + 0.1).b), high_ = smoothstep(150.0, 700.0, vWp.y);
  float remote_ = smoothstep(800.0, 3000.0, dist); tre.y = mix(tre.y, 0.40, remote_ * 0.62); tre.x = mix(tre.x, 0.86, remote_ * 0.55); tre.z *= mix(1.0, 0.32, remote_);
  kWood = smoothstep(560.0, 940.0, dist) * (1.0 - kRock * 0.55) * smoothstep(0.34, 0.44, edge_) * step(0.02, vSurf.x);
  diffuseColor.rgb *= 1.0 - vSurf.x * mix(0.24, 0.62, smoothstep(70.0, 260.0, dist)) * (1.0 - kWood);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.010, 0.019, 0.019), mix(vec3(0.045, 0.075, 0.066), vec3(0.24, 0.285, 0.30), clamp(tre.y * (0.7 + 0.6 * high_) + high_ * 0.22, 0.0, 1.0)) * stand_, tre.x), kWood * 0.96);
  nAdd += tan_ * tre.z * kWood * 1.5;
  float snowMask = (1.0 - kRock) * (1.0 - kWood);`

/** Wind-packed snow with boot prints near the crowd, rock on steep faces, distant forest as texture. */
export function terrainMaterial(tex: WorldTex, rock: string): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: '#f1f4f8', roughness: 0.88 })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tSnow: { value: tex.snow }, tPrints: { value: tex.prints }, tRock: { value: tex.rock }, uRock: { value: new THREE.Color(rock) } })
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 surf; ${VARYINGS}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = surf; vWp = position; vWn = normal;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + PARS).replace('#include <color_fragment>', '#include <color_fragment>' + SURFACE + ROCK + WOODS)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec3 wN = normalize(normalize(vWn) + vec3(nAdd.x, 0.0, -nAdd.y)); normal = normalize((viewMatrix * vec4(wN, 0.0)).xyz); }')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.86, 0.95, kRock + kWood);')
      .replace('#include <opaque_fragment>', 'outgoingLight *= mix(1.0, mix(0.07, 1.0, vSurf.z), uAtm[3].z);\n#include <opaque_fragment>')
    patchSnow(s)
  }
  return m
}
