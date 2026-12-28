import * as THREE from 'three'
import { patchSnow } from './snow.ts'
import type { WorldTex } from './textures.ts'

const VARYINGS = 'varying vec3 vSurf; varying vec3 vWp; varying vec3 vWn;'
const PARS = /* glsl */ `
${VARYINGS} uniform sampler2D tSnow, tRock, tPrints; uniform vec3 uRock; vec2 nAdd; float kRock, kWood;
float hash3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }`
/** surf.x = forest density, surf.y = next to people and machines, surf.z = distance to the venue. */
const SURFACE = /* glsl */ `
  vec3 snowPos = vWp; float dist = length(vWp - cameraPosition), nf = 1.0 - smoothstep(14.0, 70.0, dist), mf = 1.0 - smoothstep(160.0, 700.0, dist), ff = 1.0 - smoothstep(600.0, 2600.0, dist); vec3 wn = normalize(vWn);
  vec3 a = texture2D(tSnow, vWp.xz * 0.37).rgb, a2 = texture2D(tSnow, vWp.zx * 1.31 + 0.2).rgb, b = texture2D(tSnow, vWp.xz * 0.043 + 0.3).rgb, big = texture2D(tSnow, vWp.zx * 0.0061 + 0.7).rgb;
  float wild = 1.0 - vSurf.y * 0.8;
  nAdd = ((a.xy - 0.5) * 2.6 + (a2.xy - 0.5) * 1.3) * nf + (b.xy - 0.5) * 1.5 * mf * wild + (big.xy - 0.5) * 1.7 * ff;
  vec3 pr = texture2D(tPrints, vWp.xz * 0.25).rgb; float walked = smoothstep(0.25, 0.8, vSurf.y + (b.b - 0.5) * 0.9) * nf; nAdd += (pr.xy - 0.5) * 1.5 * walked;
  diffuseColor.rgb *= 1.0 - (0.62 - pr.b) * 0.5 * walked - (0.5 - a.b) * 0.10 * nf - (0.5 - big.b) * 0.12;`
const ROCK = /* glsl */ `
  vec2 tuv = abs(wn.x) > abs(wn.z) ? vWp.zy : vWp.xy, tuv2 = mat2(0.8, 0.6, -0.6, 0.8) * tuv; vec3 rk = texture2D(tRock, tuv * 0.021).rgb, rk2 = texture2D(tRock, tuv2 * vec2(0.0037, 0.0053)).rgb, rk3 = texture2D(tRock, tuv2 * 0.00107 + 0.4).rgb;
  float far_ = smoothstep(500.0, 1800.0, dist), rb = mix(rk.b, rk2.b, far_), steep = 1.0 - wn.y; kRock = smoothstep(0.30, 0.42, steep + (rk2.b - 0.5) * 0.34 + (rk3.b - 0.5) * 0.26 + (rk.b - 0.5) * 0.12 * (1.0 - far_));
  vec3 rc = uRock * (0.22 + 1.0 * rb) * (0.55 + 0.8 * rk3.b); rc = mix(rc, vec3(0.86, 0.9, 0.95), smoothstep(0.58, 0.76, rb + (1.0 - steep) * 0.55 - 0.30) * 0.85);
  nAdd = mix(nAdd, (rk.xy - 0.5) * 2.0 * mf + (rk2.xy - 0.5) * 2.0 + (rk3.xy - 0.5) * 1.3, kRock);
  diffuseColor.rgb = mix(diffuseColor.rgb, rc, kRock);`
/** Forest beyond the planted trees: a pattern of crowns that dissolves into an even tone with distance. */
const WOODS = /* glsl */ `
  vec2 tc_ = vWp.xz / 7.5 + (vec2(texture2D(tSnow, vWp.xz * 0.0097).b, texture2D(tSnow, vWp.zx * 0.0083 + 0.4).b) - 0.5) * 5.0; tc_.x += hash3(vec3(floor(tc_.y), 1.0, 5.0)); vec2 ti = floor(tc_), tf = fract(tc_) - 0.5;
  float fwT = max(fwidth(tc_.x), fwidth(tc_.y)), tr = hash3(vec3(ti, 3.0)), tr2 = hash3(vec3(ti, 9.0)); vec2 off_ = (vec2(tr, tr2) - 0.5) * 0.5;
  float crown = smoothstep(0.62, 0.05, length(tf - off_)) * (0.45 + 0.55 * tr2), tk = 1.0 - smoothstep(0.35, 1.4, fwT), wt = mix(0.36 + 0.5 * (texture2D(tSnow, vWp.xz * 0.0043).b - 0.5), crown, tk);
  float patch_ = texture2D(tSnow, vWp.xz * 0.0041).b * 0.6 + texture2D(tRock, vWp.zx * 0.0117 + 0.2).b * 0.4;
  kWood = smoothstep(560.0, 940.0, dist) * (1.0 - kRock * 0.7) * smoothstep(0.30, 0.52, vSurf.x * 0.72 + (patch_ - 0.5) * 0.7 + 0.05) * step(0.02, vSurf.x);
  diffuseColor.rgb *= 1.0 - vSurf.x * 0.24 * (1.0 - kWood);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.016, 0.030, 0.027), vec3(0.135, 0.18, 0.19), wt), kWood * 0.95); nAdd += (tf - off_) * tk * kWood * 1.6;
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
