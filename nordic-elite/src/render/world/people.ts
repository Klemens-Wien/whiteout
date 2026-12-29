import * as THREE from 'three'
import { loadGltf } from '../gltf.ts'
import { ASSET } from '../athlete/paths.ts'
import { FLAG_CELLS, NATIONS, drawFlag } from '../../data/nations.ts'
import { makeRng, type Rng } from '../../sim/rng.ts'
import { RIG } from '../athlete/assets.ts'
import { GLSL_BONES, clipId, moveTexture } from './crowdMoves.ts'
import { GLSL_ARENA, GLSL_DRESS, GLSL_MOOD, GLSL_STAND, GLSL_TINT, GLSL_TINTS, moodUniforms } from './crowdMood.ts'
import { pictureMaterial, type Pictures } from './crowdPictures.ts'
import { GLSL_WIND, air } from './windField.ts'
import type { V3 } from './Builder.ts'

/** Twelve characters from tools/assets/build_spectators.py: solid around the camera, pictures of the same figures further away. */
const CROWD = 12, CELL = 8, REACH = 24
export interface Spot { p: V3; yaw: number; s: number; lively: number }
export interface PeopleKit { models: THREE.BufferGeometry[]; moves: THREE.DataTexture }

let kit: Promise<PeopleKit> | null = null
export function loadPeople(): Promise<PeopleKit> {
  kit ??= loadGltf(ASSET('models/people.glb')).then((g) => {
    const found = new Map<string, THREE.BufferGeometry>()
    g.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) found.set(o.name, (o as THREE.Mesh).geometry) })
    return { models: Array.from({ length: CROWD }, (_, i) => found.get('p' + i)!), moves: moveTexture([RIG.m.joints as never, RIG.w.joints as never]) }
  })
  return kit
}

const JACKETS = ['#14171c', '#1b2536', '#23282f', '#2d3a34', '#4a4f57', '#7d8790', '#8c1f2a', '#b5342b', '#1e4f86', '#2f6f9f', '#c9ced3', '#5a2f4a', '#a8651f', '#3d5a45', '#c7a23a', '#e3e6e8']
const TROUSERS = ['#15171b', '#1b1f27', '#22262d', '#2c313a', '#1d2a3f', '#3a352f', '#474c54']
const HATS = ['#16181c', '#e6e8ea', '#b3222e', '#1d3f7a', '#5d6670', '#d9a62e', '#2f6b4a', '#7a2f57', '#c9ccd0']
const SKINS = ['#d3a182', '#c98f70', '#e0b295', '#b97a58', '#8d5a3c']
export interface Home { colors: [string, string]; cell: number }

/** Quilted jackets, ribbed hats and scarves: grooves along the seam coordinate, fading out before they shimmer. */
const SEAMS = /* glsl */`
  vec3 groove_(vec3 n, float seam, float hat, out float dark) {
    float line = abs(fract(seam) - 0.5) * 2.0, fine = 1.0 - smoothstep(0.12, 0.5, fwidth(seam)), on = step(1e-4, abs(seam)) * fine; dark = on * smoothstep(0.6, 1.0, line);
    float high = sqrt(max(0.0, 1.0 - line * line)) * mix(0.010, 0.0022, hat) * on; vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), a = cross(py, n), b = cross(n, px); float det = dot(px, a); vec3 slope = sign(det) * (dFdx(high) * a + dFdy(high) * b); return normalize(abs(det) * n - slope); }`
function solidMaterials(moves: THREE.Texture): [THREE.Material, THREE.Material] {
  const m = new THREE.MeshLambertMaterial(), d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), head = `#include <common>\n${GLSL_MOOD}${GLSL_STAND}`, uniforms = { tMoves: { value: moves }, ...moodUniforms() }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms)
    s.vertexShader = s.vertexShader.replace('#include <common>', `${head}${GLSL_TINTS} attribute vec4 _area; varying vec4 vA; varying vec3 vK; varying vec2 vSeam;`)
      .replace('#include <beginnormal_vertex>', `vec3 objectNormal = normal, stood = stand_(position, objectNormal, instanceMatrix); ${GLSL_TINT} vA = _area / 255.0; vK = _kind.xyz / 255.0; vSeam = vec2(_face.w * ${(60 / 32767).toFixed(8)}, _bone.w / 255.0);`).replace('#include <begin_vertex>', 'vec3 transformed = stood;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vA; varying vec3 vK; varying vec2 vSeam; ${GLSL_DRESS}`).replace('#include <clipping_planes_pars_fragment>', `#include <clipping_planes_pars_fragment>\n${SEAMS}`)
      .replace('#include <map_fragment>', 'diffuseColor.rgb = dress(vA, vK);').replace('#include <normal_fragment_maps>', 'float dark_; normal = groove_(normal, vSeam.x, max(vA.b, vK.z), dark_); diffuseColor.rgb *= 1.0 - 0.3 * dark_;')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= mix(0.4, 1.0, vSeam.y); reflectedLight.directDiffuse *= mix(0.75, 1.0, vSeam.y);').replace('#include <opaque_fragment>', GLSL_ARENA.replace('(0.35', 'mix(0.45, 1.0, vSeam.y) * (0.35') + '\n#include <opaque_fragment>')
  }
  d.onBeforeCompile = (s) => { Object.assign(s.uniforms, uniforms); s.vertexShader = s.vertexShader.replace('#include <common>', head).replace('#include <begin_vertex>', 'vec3 still_ = vec3(0.0, 1.0, 0.0), transformed = stand_(position, still_, instanceMatrix);') }
  m.customProgramCacheKey = () => 'ne-people-solid'; d.customProgramCacheKey = () => 'ne-people-solid-depth'
  return [m, d]
}

/** Everyone who watches: pictures far away, solid figures around the camera, friends that dress and cheer alike. */
export class People extends THREE.Group {
  private spots: Spot[]
  private who: Float32Array
  private tint: Record<'cJ' | 'cT' | 'cH' | 'cS', Uint8Array>
  private place: THREE.InstancedBufferAttribute | null = null
  private near: THREE.InstancedMesh[] = []
  private grid = new Map<number, number[]>()
  private hidden: number[] = []
  private last = new THREE.Vector3(1e9, 0, 0)
  private own: { dispose(): void }[] = []
  private max: number
  private groups: { x: number; y: number; z: number; n: number }[] = []
  constructor(k: PeopleKit, spots: Spot[], o: { home: Home; near: number; pictures: Pictures }) {
    super()
    this.spots = spots; this.max = o.near; const n = spots.length
    this.who = new Float32Array(n * 4); this.tint = { cJ: new Uint8Array(n * 3), cT: new Uint8Array(n * 3), cH: new Uint8Array(n * 3), cS: new Uint8Array(n * 3) }
    if (!n) return
    this.gather(); this.dress(o.home); this.waving(k, o.home); this.pictures(o.pictures); if (o.near) this.solids(k)
  }
  private dress(home: Home) {
    const r = makeRng(this.spots.length + 11), c = new THREE.Color(), put = (a: Uint8Array, i: number, hex: string) => { c.set(hex).offsetHSL(r.range(-0.01, 0.01), 0, r.range(-0.03, 0.03)); a.set([c.r * 255, c.g * 255, c.b * 255], i * 3) }
    let left = 0, mood = 0, fans = false
    this.spots.forEach((s, i) => {
      if (left-- <= 0) { left = r.int(1, 6); mood = r.next(); fans = r.next() < 0.34 }
      this.who.set([r.int(0, CROWD - 1), Math.min(0.999, Math.max(0, mood + r.range(-0.13, 0.13))), r.range(0.02, 1), s.lively], i * 4)
      put(this.tint.cJ, i, fans && r.next() < 0.14 ? home.colors[0] : pickOf(JACKETS, r)); put(this.tint.cT, i, pickOf(TROUSERS, r)); put(this.tint.cH, i, fans && r.next() < 0.6 ? home.colors[r.next() < 0.6 ? 0 : 1] : pickOf(HATS, r)); put(this.tint.cS, i, SKINS[Math.min(4, Math.floor(r.next() ** 2.3 * 5))]!)
    })
  }
  private pictures(p: Pictures) {
    const g = new THREE.InstancedBufferGeometry(), n = this.spots.length
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, -0.5, 1, 0, 0.5, 1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setIndex([0, 1, 2, 1, 3, 2])
    this.place = new THREE.InstancedBufferAttribute(new Float32Array(this.spots.flatMap((s) => [...s.p, s.s])), 4).setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('aP', this.place); g.setAttribute('aYaw', new THREE.InstancedBufferAttribute(new Float32Array(this.spots.map((s) => s.yaw)), 1)); g.setAttribute('who', new THREE.InstancedBufferAttribute(this.who, 4))
    for (const [name, a] of Object.entries(this.tint)) g.setAttribute(name, new THREE.InstancedBufferAttribute(a, 3, true))
    g.instanceCount = n; const mat = pictureMaterial(p), m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; this.add(m); this.own.push(g, mat)
  }
  private solids(k: PeopleKit) {
    const [mat, depth] = solidMaterials(k.moves); this.own.push(mat, depth)
    this.spots.forEach((s, i) => { const key = keyOf(s.p[0], s.p[2]), l = this.grid.get(key); if (l) l.push(i); else this.grid.set(key, [i]) })
    for (const model of k.models) {
      const g = new THREE.BufferGeometry(); g.index = model.index; for (const [name, a] of Object.entries(model.attributes)) g.setAttribute(name, a)
      g.setAttribute('who', new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4)); for (const name of ['cJ', 'cT', 'cH', 'cS']) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Uint8Array(this.max * 3), 3, true))
      const m = new THREE.InstancedMesh(g, mat, this.max); m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.customDepthMaterial = depth; this.near.push(m); this.add(m); this.own.push(g, m)
    }
  }
  private waving(k: PeopleKit, home: Home) {
    const r = makeRng(this.spots.length + 5), at: Hand[] = []
    this.spots.forEach((s, i) => { if (s.lively > 0.5 && at.length < 170 && r.next() < 0.05) { const j = i * 4; this.who[j + 2] = -this.who[j + 2]!; at.push({ p: s.p, yaw: s.yaw, s: s.s, who: [...this.who.subarray(j, j + 4)], cell: r.next() < 0.6 ? home.cell : r.int(0, FLAG_CELLS - 1), size: r.range(0.7, 1.25) }) } })
    if (at.length) { const m = handFlags(at, k); this.add(m); this.own.push(m.geometry, m.material as THREE.Material) }
  }
  private around(cam: THREE.Vector3): [number, number][] {
    const out: [number, number][] = [], ci = Math.floor(cam.x / CELL), cj = Math.floor(cam.z / CELL), span = Math.ceil(REACH / CELL)
    for (let i = -span; i <= span; i++) for (let j = -span; j <= span; j++) for (const id of this.grid.get(keyOf((ci + i) * CELL + 1, (cj + j) * CELL + 1)) ?? []) {
      const p = this.spots[id]!.p, d = (p[0] - cam.x) ** 2 + (p[1] + 1 - cam.y) ** 2 + (p[2] - cam.z) ** 2; if (d < REACH * REACH) out.push([d, id])
    }
    return out.sort((a, b) => a[0] - b[0]).slice(0, this.max)
  }
  /** Swaps pictures for solid figures close to the camera. */
  update(cam: THREE.Vector3) {
    if (!this.near.length || !this.place || cam.distanceToSquared(this.last) < 2.5) return
    this.last.copy(cam); const a = this.place.array as Float32Array, before = this.hidden; this.hidden = []
    for (const i of before) a[i * 4 + 3] = this.spots[i]!.s
    for (const m of this.near) m.count = 0
    for (const [, id] of this.around(cam)) { this.stand(id); this.hidden.push(id); a[id * 4 + 3] = 0 }
    for (const m of this.near) { m.visible = m.count > 0; if (m.visible) for (const at of [m.instanceMatrix, ...['who', 'cJ', 'cT', 'cH', 'cS'].map((k) => m.geometry.getAttribute(k))]) at.needsUpdate = true }
    if (before.length || this.hidden.length) this.place.needsUpdate = true
  }
  private stand(id: number) {
    const s = this.spots[id]!, m = this.near[this.who[id * 4]!]!, k = m.count++
    m.setMatrixAt(k, POSE.m.compose(POSE.p.set(...s.p), POSE.q.setFromAxisAngle(UP, s.yaw), POSE.s.setScalar(s.s)))
    ;(m.geometry.getAttribute('who').array as Float32Array).set(this.who.subarray(id * 4, id * 4 + 4), k * 4)
    for (const [name, a] of Object.entries(this.tint)) (m.geometry.getAttribute(name).array as Uint8Array).set(a.subarray(id * 3, id * 3 + 3), k * 3)
  }
  /** Where the voices come from for somebody at `at` whose right hand points along `right`: side (-1..1) and closeness (0..1). */
  heard(at: THREE.Vector3, right: THREE.Vector3): { pan: number; near: number } {
    let loud = 0, turn = 0
    for (const g of this.groups) { const dx = g.x - at.x, dz = g.z - at.z, d2 = dx * dx + dz * dz + (g.y - at.y) ** 2, w = g.n / (d2 + 120); loud += w; turn += (w * (dx * right.x + dz * right.z)) / Math.sqrt(d2 + 9) }
    return { pan: loud ? turn / loud : 0, near: 1 - Math.exp(-loud * 1.4) }
  }
  private gather() {
    const cells = new Map<number, { x: number; y: number; z: number; n: number }>()
    for (const { p: [x, y, z], lively } of this.spots) { const key = Math.floor(x / 16) * 10007 + Math.floor(z / 16), g = cells.get(key); if (g) { g.x += x; g.y += y; g.z += z; g.n++ } else cells.set(key, { x, y, z, n: lively > 0.5 ? 1 : 0.3 }) }
    this.groups = [...cells.values()].map((g) => { const k = 1 / Math.max(1, g.n); return { x: g.x * k, y: g.y * k, z: g.z * k, n: g.n } })
  }
  dispose() { for (const d of this.own) d.dispose() }
}
const UP = new THREE.Vector3(0, 1, 0), POSE = { m: new THREE.Matrix4(), p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() }
const keyOf = (x: number, z: number) => (Math.floor(x / CELL) + 2000) * 5000 + Math.floor(z / CELL) + 2000
const pickOf = (list: string[], r: Rng) => list[r.int(0, list.length - 1)]!

interface Hand { p: V3; yaw: number; s: number; who: number[]; cell: number; size: number }
let flagSheet: THREE.CanvasTexture | null = null
function flags(): THREE.CanvasTexture {
  if (flagSheet) return flagSheet
  const c = document.createElement('canvas'); c.width = 1024; c.height = 384; const g = c.getContext('2d')!
  NATIONS.forEach((n, i) => drawFlag(g, n.flag, (i % 8) * 128, Math.floor(i / 8) * 128, 128, 128)); flagSheet = new THREE.CanvasTexture(c); flagSheet.colorSpace = THREE.SRGBColorSpace; return flagSheet
}
const HAND_R = 16
/** Flags on short sticks in the right hand of a spectator. The first vertices are the stick, the rest is cloth. */
function handFlags(at: Hand[], k: PeopleKit): THREE.Mesh {
  const cloth = new THREE.PlaneGeometry(1, 1, 7, 3).translate(0.5, 0.5, 0), stick = [-0.012, 0, 0, 0.012, 0, 0, -0.012, 1, 0, 0.012, 1, 0], pos = [...stick, ...Array.from(cloth.getAttribute('position').array)], part = [1, 1, 1, 1, ...Array.from({ length: cloth.getAttribute('position').count }, () => 0)]
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(part, 1)); g.setIndex([0, 1, 2, 1, 3, 2, ...Array.from(cloth.index!.array, (i) => i + 4)])
  const women = k.models.map((m) => m.getAttribute('_kind').getW(0) / 255), put = (name: string, n: number, v: (h: Hand) => number[]) => g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(at.flatMap(v)), n))
  put('aP', 4, (h) => [...h.p, h.s]); put('aS', 4, (h) => [h.cell, women[h.who[0]!]!, h.size, h.yaw]); put('who', 4, (h) => h.who); g.instanceCount = at.length; cloth.dispose()
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), J = [RIG.m, RIG.w].map((r) => `vec3(${(r.joints as unknown as Record<string, number[]>).handR!.map((x) => x.toFixed(4)).join(', ')})`)
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tA: { value: flags() }, tMoves: { value: k.moves } }, moodUniforms(), air)
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float part; attribute vec4 aP, aS; varying vec2 vU; varying float vK, vW;${GLSL_WIND}${GLSL_MOOD}${GLSL_BONES}`).replace('#include <begin_vertex>', FLAG_MOVES.replace('MAN', J[0]!).replace('WOMAN', J[1]!))
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tA; varying vec2 vU; varying float vK, vW;').replace('#include <map_fragment>', 'diffuseColor.rgb = vK > 0.5 ? vec3(0.35, 0.27, 0.18) : texture2D(tA, vU).rgb * (0.88 + vW * 2.4);')
  }
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; return mesh
}
const FLAG_MOVES = /* glsl */`mood_(aP.xz); float up = clamp(wClap + wCheer, 0.0, 1.0); vec4 fist = vec4(${HAND_R}.0, 0.0, 255.0, 0.0); mX = mY = mZ = vec4(0.0); bend_(fist, loop_(aS.y, ${clipId('hold').toFixed(1)}, tIdle), 1.0 - up); bend_(fist, loop_(aS.y, ${clipId('wave').toFixed(1)}, tClap), up);
  vec3 joint = aS.y < 0.5 ? MAN : WOMAN, fore = normalize(turned_(vec3(joint.x * 0.9, -0.13, 0.2))), hand = moved_(joint) + fore * 0.07; float cy = cos(aS.w), sy = sin(aS.w); hand.xz = vec2(cy * hand.x + sy * hand.z, cy * hand.z - sy * hand.x); fore.xz = vec2(cy * fore.x + sy * fore.z, cy * fore.z - sy * fore.x);
  vec2 wind_ = airAt(aP.xz); float speed_ = length(wind_), k = smoothstep(0.2, 4.0, speed_), swing = cos(tClap * 12.5664) * up; vec2 uW = speed_ > 0.01 ? wind_ / speed_ : uFront; vec3 right = vec3(cy, 0.0, -sy), wind = vec3(uW.x, 0.0, uW.y), cross_ = vec3(uW.y, 0.0, -uW.x); float ph = who.z * 40.0;
  vec3 pole = normalize(vec3(0.0, 1.0, 0.0) + fore * 0.35 + right * swing * 0.5 + wind * 0.1 * k); float ripple = mix(sin(uT * 4.0 - position.x * 4.5 + ph), sin(uT * 10.0 - position.x * 8.0 + ph), k) * position.x * 0.12; vec3 along = normalize(wind * (0.2 + k) - right * swing * 1.3 - vec3(0.0, 0.9 - 0.7 * max(k, abs(swing)), 0.0));
  vec3 transformed = aP.xyz + hand * aP.w + (part > 0.5 ? pole * (position.y * 1.3 - 0.12) + right * position.x : pole * (0.64 + position.y * 0.52) + along * position.x * 0.78 + cross_ * ripple) * aS.z;
  vU = vec2((mod(aS.x, 8.0) + 0.01 + position.x * 0.98) / 8.0, 1.0 - (floor(aS.x / 8.0) + 0.99 - position.y * 0.98) / 3.0); vK = part; vW = ripple;`
