import * as THREE from 'three'
import type { WorldTex } from '../textures.ts'
import { TRACK_HALF, type Station } from './site.ts'

/** Cross-section from the centre outwards: offset and height above the bottom of the grooves. Cooled ice tracks between plastic frames, rolled snow beside them. */
const PROFILE: [x: number, h: number][] = [[0, 0.024], [0.068, 0.027], [0.084, 0], [0.216, 0], [0.232, 0.027], [0.4, 0.03], [0.425, 0.044], [0.86, 0.05], [TRACK_HALF, 0.062]]
const LANE = 0.15
const PARS = /* glsl */ `
varying vec2 vRun; uniform sampler2D tSnow; float kIce, kFrame; vec2 kTilt;
float edgeOf(float x, float at, float aw) { return smoothstep(at + aw, at - aw, x); }`
const SURFACE = /* glsl */ `#include <color_fragment>
  { float ax = abs(vRun.x), aw = fwidth(vRun.x) * 0.7 + 0.002; kIce = edgeOf(abs(ax - ${LANE.toFixed(2)}), 0.066, aw); kFrame = edgeOf(ax, 0.42, aw) * (1.0 - kIce);
    vec3 streak = texture2D(tSnow, vec2(vRun.x * 2.3, vRun.y * 0.013)).rgb, fine = texture2D(tSnow, vec2(vRun.x * 9.0, vRun.y * 0.05)).rgb, grain = texture2D(tSnow, vRun * 0.7).rgb;
    float joint = 1.0 - smoothstep(0.0, 0.012 + fwidth(vRun.y), abs(fract(vRun.y / 1.5) - 0.5) * 1.5 - 0.0), rolled = 0.5 + 0.5 * sin(vRun.y * 41.0);
    float wall = edgeOf(abs(abs(ax - 0.15) - 0.075), 0.009, aw);
    vec3 ice = mix(vec3(0.30, 0.44, 0.57), vec3(0.62, 0.76, 0.86), streak.b * 0.75 + fine.b * 0.25), frame = mix(vec3(0.52, 0.60, 0.66), vec3(0.20, 0.27, 0.33), wall) * (0.92 + 0.14 * grain.b) * (1.0 - joint * 0.45);
    vec3 snow = vec3(0.88, 0.91, 0.94) * (0.86 + 0.22 * grain.b) * (0.94 + 0.1 * streak.b) * (1.0 - 0.09 * rolled * (1.0 - smoothstep(0.02, 0.12, fwidth(vRun.y))));
    diffuseColor.rgb = ice * kIce + frame * kFrame + snow * (1.0 - kIce - kFrame); kTilt = vec2((streak.x - 0.5) * 0.5 + (fine.x - 0.5) * 0.4, 0.0) * kIce + (grain.xy - 0.5) * 0.9 * (1.0 - kIce) * (1.0 - kFrame * 0.6); }`
function trackMaterial(tex: WorldTex): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  m.onBeforeCompile = (s) => {
    s.uniforms.tSnow = { value: tex.snow }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 run; varying vec2 vRun;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRun = run;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + PARS).replace('#include <color_fragment>', SURFACE)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = 0.13 * kIce + 0.42 * kFrame + 0.8 * (1.0 - kIce - kFrame);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + (viewMatrix * vec4(kTilt.x, 0.0, kTilt.y, 0.0)).xyz * 0.5);')
  }
  return m
}
/** The running surface with two ice tracks that the skis really sink into. */
export function buildTrack(line: Station[], tex: WorldTex): THREE.Mesh {
  const across = [...PROFILE.slice(1).reverse().map(([x, h]) => [-x, h] as const), ...PROFILE], m = across.length, pos: number[] = [], run: number[] = [], idx: number[] = []
  line.forEach((s, j) => across.forEach(([x, h], i) => {
    pos.push(x, s.y + h, s.z); run.push(x, s.q); const n = j * m + i
    if (j < line.length - 1 && i < m - 1) idx.push(n, n + 1, n + m, n + 1, n + m + 1, n + m)
  }))
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('run', new THREE.Float32BufferAttribute(run, 2)); g.setIndex(idx); g.computeVertexNormals()
  const track = new THREE.Mesh(g, trackMaterial(tex)); track.receiveShadow = true; return track
}
