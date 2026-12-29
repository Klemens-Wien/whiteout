import * as THREE from 'three'

/** Strength of lamps and lit windows, follows the weather. */
export const buildGlow = { value: 0 }
const PARS = /* glsl */ `
varying vec4 vSurf; varying vec3 vWp; varying vec3 vWn; uniform sampler2D tN; uniform float uGlow; float kSnow, kLit, kDirt; vec2 kSlope;
float cellHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float seam(float x, float w) { float aa = fwidth(x) + 0.0001; return smoothstep(w + aa, w * 0.4, abs(fract(x + 0.5) - 0.5)) * min(1.0, 1.6 * w / aa); }`
/** Boards 14 cm wide with grain and gaps, concrete cast in panels with tie holes and runs, glass with frames and lit rooms. */
const SURFACE = /* glsl */ `#include <color_fragment>
  vec3 wn = normalize(vWn); bool top = abs(wn.y) > 0.6; vec2 wuv = top ? vWp.xz : vec2(abs(wn.x) > abs(wn.z) ? vWp.z : vWp.x, vWp.y);
  float gr = texture2D(tN, wuv * 0.11).b, fineN = texture2D(tN, wuv * 0.83).b, run = texture2D(tN, vec2(wuv.x * 0.35, wuv.y * 0.02)).b, kind = vSurf.w; kSlope = vec2(0.0); kLit = 0.0;
  diffuseColor.rgb *= mix(1.0, 0.72 + 0.5 * gr, 0.5 * vSurf.x) * mix(1.0, 0.84 + 0.28 * run, vSurf.x * (1.0 - vSurf.y));
  if (kind > 0.5 && kind < 1.5) { vec2 q = top ? wuv.yx : wuv; float b = q.y / 0.14, id = floor(b), tone = cellHash(vec2(id, floor(q.x / 3.7 + cellHash(vec2(id, 3.0)))));
    vec3 grain = texture2D(tN, vec2(q.x * 0.09 + tone * 7.0, q.y * 2.3)).rgb; diffuseColor.rgb *= (0.70 + 0.42 * tone) * (0.72 + 0.56 * grain.b); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.33))) * vec3(1.02, 1.0, 0.97), 0.55);
    float gap = seam(b, 0.045); diffuseColor.rgb *= 1.0 - 0.72 * gap; kSlope.y = (grain.y - 0.5) * 0.7; }
  else if (kind > 1.5 && kind < 2.5) { vec2 q = wuv / vec2(2.4, 1.2); float j = max(seam(q.x, 0.006), seam(q.y, 0.012)); vec2 h = (fract(q) - 0.5) * vec2(2.4, 1.2); float hole = 1.0 - smoothstep(0.02, 0.035, length(vec2(abs(h.x) - 0.6, h.y)));
    diffuseColor.rgb *= (0.90 + 0.16 * cellHash(floor(q))) * (0.86 + 0.26 * fineN) * (1.0 - 0.35 * j) * (1.0 - 0.5 * hole * step(fwidth(wuv.x), 0.05)); }
  else if (kind > 6.5) { float row = wuv.y / 0.14, id = floor(row), near = 1.0 - smoothstep(0.2, 0.7, fwidth(row)); vec2 cell = vec2(floor(wuv.x / 0.085 + cellHash(vec2(id, 5.0)) * 3.0), id); float tone = cellHash(cell), weather = texture2D(tN, wuv * 0.05).b;
    diffuseColor.rgb *= (0.62 + 0.62 * tone) * mix(0.86, (0.55 + 0.6 * smoothstep(0.0, 0.3, fract(row))) * (1.0 - 0.25 * seam(wuv.x / 0.085 + cellHash(vec2(id, 5.0)) * 3.0, 0.05)), near); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.33))) * vec3(0.98, 0.95, 0.92), smoothstep(0.35, 0.75, weather) * 0.6); kSlope.y = near * 0.5 * smoothstep(0.75, 1.0, fract(row)); }
  else if (kind > 5.5) { vec2 q = wuv / vec2(1.25, 2.9); float j = max(seam(q.x, 0.008), seam(q.y, 0.004)); diffuseColor.rgb *= (0.95 + 0.08 * cellHash(floor(q))) * (1.0 - 0.55 * j); }
  else if (kind > 4.5) { float r = wuv.x / 0.13, f = fract(r), near = 1.0 - smoothstep(0.15, 0.6, fwidth(r)), tone = cellHash(vec2(floor(r), floor(wuv.y / 2.4 + cellHash(vec2(floor(r), 1.0))))), slat = smoothstep(0.0, 0.06, f) * smoothstep(0.78, 0.72, f);
    vec3 grain = texture2D(tN, vec2(r * 0.31, wuv.y * 0.09)).rgb; diffuseColor.rgb *= (0.76 + 0.34 * tone) * (0.8 + 0.4 * grain.b) * mix(0.74, mix(0.2, 1.0, slat), near); kSlope.x = near * 0.6 * (smoothstep(0.0, 0.08, f) * smoothstep(0.2, 0.12, f) - smoothstep(0.55, 0.63, f) * smoothstep(0.78, 0.7, f)); }
  else if (kind > 3.5) { float r = wuv.x / 0.3, f = fract(r), near = 1.0 - smoothstep(0.12, 0.5, fwidth(r)), sheet = cellHash(floor(wuv / vec2(1.2, 3.1)));
    kSlope.x = near * 0.85 * (smoothstep(0.0, 0.03, f) * smoothstep(0.15, 0.12, f) - smoothstep(0.5, 0.53, f) * smoothstep(0.65, 0.62, f)); diffuseColor.rgb *= (0.93 + 0.12 * sheet) * (1.0 - 0.28 * near * smoothstep(0.58, 0.68, f)) * (1.0 - 0.3 * seam(wuv.y / 3.1, 0.006)); }
  else if (kind > 2.5) { vec2 q = wuv / vec2(1.25, 3.4); float fr = max(seam(q.x, 0.03), seam(q.y, 0.012)), room = cellHash(floor(q)); kLit = (1.0 - fr) * step(0.45, room) * (0.35 + 0.65 * smoothstep(0.1, 0.9, fract(q.y))); diffuseColor.rgb = mix(diffuseColor.rgb * 0.7, vec3(0.42, 0.44, 0.47), fr); }
  kSnow = smoothstep(0.72, 0.88, wn.y + (gr - 0.5) * 0.3 + (fineN - 0.5) * 0.12) * (1.0 - step(0.5, vSurf.z)) * step(-0.5, vSurf.z); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.91, 0.95), kSnow);`
/** Painted and raw structure material: roughness, metalness, light and kind come from the vertices, wear from noise. */
export function structureMaterial(noise: THREE.Texture): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide })
  m.onBeforeCompile = (s) => {
    s.uniforms.tN = { value: noise }; s.uniforms.uGlow = buildGlow
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 surf; varying vec4 vSurf; varying vec3 vWp; varying vec3 vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = surf; vWp = (modelMatrix * vec4(position, 1.0)).xyz; vWn = normalize(mat3(modelMatrix) * objectNormal);')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + PARS).replace('#include <color_fragment>', SURFACE)
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(normalize(vWn).z * kSlope.x, kSlope.y, -normalize(vWn).x * kSlope.x, 0.0)).xyz * (1.0 - kSnow));')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(vSurf.x, 0.92, kSnow);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y * (1.0 - kSnow) * (vSurf.w > 2.5 && vSurf.w < 3.5 ? 0.4 : 1.0);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += (vSurf.w > 2.5 && vSurf.w < 3.5 ? vec3(1.0, 0.76, 0.46) * kLit * (0.02 + uGlow * 0.32) : vColor.rgb * max(vSurf.z, 0.0) * (0.35 + uGlow * 1.6));')
  }
  return m
}
