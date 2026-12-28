import * as THREE from 'three'
import { loadGltf } from '../gltf.ts'
import { ASSET } from '../athlete/paths.ts'
import type { VenueLook } from '../../data/venues.ts'
import { crowdState, windState } from './crowd.ts'
import type { WorldTex } from './textures.ts'

/** Order of the impostor atlas, see tools/assets/build_forest.py: [model, height, height of the picture] in metres. */
export const PLANTS: [string, number, number][] = [
  ['spruce_0', 18, 18.72], ['spruce_1', 24, 24.96], ['spruce_2', 16, 16.64], ['spruce_3', 20, 20.8], ['spruce_4', 7.5, 7.8], ['spruce_5', 3.2, 4.12], ['pine_0', 19, 19.76], ['pine_1', 13, 13.52],
  ['birch_0', 13, 13.52], ['birch_1', 10, 10.4], ['larch_0', 20, 20.8], ['bush_0', 2.3, 6.18], ['bush_1', 1.2, 4.12], ['spruce_6', 1.5, 2.55], ['grass_0', 0.75, 2.27], ['spruce_7', 21, 21.84],
]
/** What grows where: [atlas cell, share]. young stands between the trees, low grows at the edge of the trail. */
export interface Woods { trees: [number, number][]; young: [number, number][]; low: [number, number][] }
const LAPLAND: Woods = { trees: [[2, 5], [3, 5], [6, 2], [7, 2], [0, 1]], young: [[4, 3], [5, 4], [2, 2]], low: [[11, 3], [12, 4], [13, 3], [5, 2]] }
const NORWAY: Woods = { trees: [[0, 4], [1, 3], [3, 3], [15, 2], [6, 2]], young: [[4, 4], [5, 3], [9, 1]], low: [[11, 4], [12, 3], [13, 2], [14, 2]] }
const ALPS: Woods = { trees: [[0, 5], [1, 4], [15, 3], [10, 2]], young: [[4, 5], [5, 3], [0, 1]], low: [[11, 2], [12, 3], [13, 4], [14, 2]] }
const HILLS: Woods = { trees: [[0, 5], [1, 5], [15, 2], [3, 1]], young: [[4, 4], [5, 3]], low: [[11, 3], [12, 3], [13, 3], [14, 3]] }
export const woodsOf = (look: VenueLook): Woods => (look.mountains === 'fjell' ? ((look.laden ?? 0) > 0.85 ? LAPLAND : NORWAY) : look.mountains === 'mid' ? HILLS : ALPS)
export function pick(list: [number, number][], q: number): number {
  let left = q * list.reduce((s, [, w]) => s + w, 0)
  for (const [k, w] of list) { left -= w; if (left <= 0) return k }
  return list[0]![0]
}
const models = new Map<string, Promise<THREE.BufferGeometry>>()
export function loadModel(name: string): Promise<THREE.BufferGeometry> {
  let p = models.get(name)
  if (!p) {
    p = loadGltf(ASSET(`models/${name}.glb`)).then((g) => { let o: THREE.BufferGeometry | null = null; g.scene.traverse((m) => { if ((m as THREE.Mesh).isMesh) o = (m as THREE.Mesh).geometry }); return o! })
    models.set(name, p)
  }
  return p
}

const SWAY = 'uniform float uTime; uniform float uWind; uniform float uLaden;'
const uniforms = (tex: WorldTex, laden: number) => ({ tA: { value: tex.trees }, tNo: { value: tex.treesN }, uLaden: { value: laden }, uTime: crowdState.time, uWind: windState.power })
const BILL_V = /* glsl */ `#include <common>
  attribute vec4 aP; attribute vec4 aT; varying vec2 vU; varying vec3 vR; varying vec3 vF; varying vec2 vShade; ${SWAY}`
/** Upright picture that turns to the camera. aP = place and size, aT = cell + light, height of the picture, mirror, foot. */
const BILL_P = /* glsl */ `
  vec3 toC = cameraPosition - aP.xyz; toC.y = 0.0; vF = normalize(toC + vec3(1e-4, 0.0, 0.0)); vR = vec3(vF.z, 0.0, -vF.x); float hh = aT.y * aP.w, cell = floor(aT.x);
  float bend = sin(uTime * 1.25 + aP.x * 0.31 + aP.z * 0.17) * position.y * position.y * hh * 0.006 * uWind;
  vec3 transformed = aP.xyz + vR * (position.x * hh * 0.5 * aT.z + bend) + vec3(0.0, position.y * hh + aT.w * aP.w, 0.0);
  vU = vec2((mod(cell, 8.0) + 0.5 + position.x * 0.985) / 8.0, (1.0 - floor(cell / 8.0) + clamp(position.y, 0.004, 0.994)) * 0.5); vShade = vec2(fract(aP.x * 0.37 + aP.z * 0.71), clamp((fract(aT.x) - 0.5) * 2.04, 0.0, 1.0));`
const BILL_F = /* glsl */ `
  vec4 tc = texture2D(tA, vU, -0.6); float al = clamp((tc.a - 0.42) / max(fwidth(tc.a), 0.0001) + 0.5, 0.0, 1.0); if (al < 0.05) discard;
  vec3 tn = texture2D(tNo, vU).xyz; vec2 px = fwidth(vU * vec2(2048.0, 1024.0)); float far_ = clamp(log2(max(px.x, px.y)) * 0.5, 0.0, 1.0), limit = 1.0 - 0.9 * uLaden;
  float cover = mix(smoothstep(limit - 0.06, limit + 0.06, tn.z) * step(0.04, tn.z), min(tn.z * 1.45 * uLaden, 0.9), far_);
  vec3 green = pow(tc.rgb, vec3(1.06)) * mix(vec3(0.72, 0.80, 0.86), vec3(1.16, 1.06, 0.92), vShade.x) * mix(0.6, 1.0, smoothstep(0.0, 0.3, fract(vU.y * 2.0)));
  tn = vec3(tn.xy * 2.0 - 1.0, 0.0); tn.z = sqrt(max(0.02, 1.0 - dot(tn.xy, tn.xy)));
  diffuseColor = vec4(mix(green, vec3(0.80, 0.85, 0.92) * (0.74 + 0.26 * smoothstep(0.0, 0.8, tn.y)), cover), al);`
/** Trees, bushes and grass as pictures of the real models: colour, slope and a mask that says how much winter each lump of snow needs. */
export function impostorMaterials(tex: WorldTex, laden: number): [THREE.Material, THREE.Material] {
  const flat = laden * 0.8, mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaToCoverage: true }), vertex = (v: string) => v.replace('#include <common>', BILL_V).replace('#include <begin_vertex>', BILL_P)
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms(tex, flat)); s.vertexShader = vertex(s.vertexShader)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tA, tNo; uniform float uLaden; varying vec2 vU; varying vec3 vR; varying vec3 vF; varying vec2 vShade;').replace('#include <map_fragment>', BILL_F)
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(vR * tn.x + vec3(0.0, tn.y + 0.12, 0.0) + vF * tn.z, 0.0)).xyz);')
      .replace('#include <opaque_fragment>', 'outgoingLight *= mix(1.0, mix(0.05, 1.0, vShade.y), uAtm[3].z);\n#include <opaque_fragment>')
  }
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide })
  depth.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms(tex, flat)); s.vertexShader = vertex(s.vertexShader)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tA; varying vec2 vU;').replace('#include <map_fragment>', 'if (texture2D(tA, vU).a < 0.4) discard;')
  }
  return [mat, depth]
}
/** Branches close to the camera. Snow lumps that need more winter than the venue has fold away. */
export function branchMaterial(tex: WorldTex, laden: number): THREE.Material {
  const m = new THREE.MeshLambertMaterial({ map: tex.branch, alphaTest: 0.4, side: THREE.DoubleSide, alphaToCoverage: true })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms(tex, laden))
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec2 _shade; varying vec2 vPlant; varying float vTone; ${SWAY}`).replace('#include <begin_vertex>', `#include <begin_vertex>
      vPlant = _shade / 255.0; vTone = fract(instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.71); if (vPlant.y > 0.03 && vPlant.y > uLaden) transformed = vec3(0.0);
      transformed.xz += sin(uTime * 1.25 + instanceMatrix[3].x * 0.31 + position.y * 0.4 + position.xz * 1.7) * 0.012 * uWind * length(position.xz) + sin(uTime * 1.25 + instanceMatrix[3].x * 0.31) * position.y * position.y * 0.0003 * uWind;`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPlant; varying float vTone;').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n { float isSnow = step(0.03, vPlant.y); diffuseColor.rgb *= mix(vPlant.x * mix(vec3(0.80, 0.88, 0.94), vec3(1.22, 1.12, 0.96), vTone), vec3(0.62 + 0.38 * vPlant.x), isSnow); }')
  }
  return m
}
