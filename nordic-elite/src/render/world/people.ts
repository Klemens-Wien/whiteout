import * as THREE from 'three'
import { loadGltf } from '../gltf.ts'
import { ASSET } from '../athlete/paths.ts'
import { FLAG_CELLS, NATIONS, drawFlag } from '../../data/nations.ts'
import { makeRng, type Rng } from '../../sim/rng.ts'
import { crowdState } from './crowd.ts'
import { GLSL_WIND, air } from './windField.ts'
import type { V3 } from './Builder.ts'
import { loadTex } from './textures.ts'

/** Sixteen characters from tools/assets/build_people.py: pictures for all, solid models for eight of them. */
const NEAR_IDS = [0, 1, 4, 5, 8, 9, 12, 13], modelOf = (who: number) => NEAR_IDS.indexOf(who & ~2)
const CELL = 8, REACH = 24, PICTURE = { w: 1.15, h: 2.3, foot: 0.02 }
export interface Spot { p: V3; yaw: number; s: number; lively: number }
export interface PeopleKit { area: THREE.Texture; normal: THREE.Texture; models: THREE.BufferGeometry[] }

let kit: Promise<PeopleKit> | null = null
export function loadPeople(): Promise<PeopleKit> {
  kit ??= Promise.all([loadTex('people.webp', { aniso: 4 }), loadTex('people_normal.webp', { aniso: 4 }), loadGltf(ASSET('models/people.glb'))]).then(([area, normal, g]) => {
    const found = new Map<string, THREE.BufferGeometry>()
    g.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) found.set(o.name, (o as THREE.Mesh).geometry) })
    return { area, normal, models: NEAR_IDS.map((i) => found.get('p' + i)!) }
  })
  return kit
}

const JACKETS = ['#14171c', '#1b2536', '#23282f', '#2d3a34', '#4a4f57', '#7d8790', '#8c1f2a', '#b5342b', '#1e4f86', '#2f6f9f', '#c9ced3', '#5a2f4a', '#a8651f', '#3d5a45', '#c7a23a', '#e3e6e8']
const TROUSERS = ['#15171b', '#1b1f27', '#22262d', '#2c313a', '#1d2a3f', '#3a352f', '#474c54']
const HATS = ['#16181c', '#e6e8ea', '#b3222e', '#1d3f7a', '#5d6670', '#d9a62e', '#2f6b4a', '#7a2f57', '#c9ccd0']
const SKINS = ['#d3a182', '#c98f70', '#e0b295', '#b97a58', '#8d5a3c']
export interface Home { colors: [string, string]; cell: number }

const MOTION = /* glsl */`
  float ph_ = who.y * 6.283, want_ = clamp(uEx * who.w * 1.5 - who.y * 0.62, 0.0, 1.0), beat_ = sin(uT * (2.4 + who.y * 2.6) + ph_);
  float cheer_ = smoothstep(0.10, 0.34, want_ + 0.12 * sin(uT * (0.5 + who.y) + ph_ * 3.0)), hop_ = max(0.0, beat_) * cheer_ * want_ * 0.13, lean_ = sin(uT * (0.7 + who.y * 0.6) + ph_) * (0.012 + 0.03 * cheer_);`
const HEAD = /* glsl */`attribute vec4 who; attribute vec3 cJ, cT, cH, cS; uniform float uEx, uT; varying vec3 vJ, vT, vH, vS;`
const PASS = 'vJ = cJ; vT = cT; vH = cH; vS = cS;'
const DRESS = /* glsl */`vec3 dress(vec4 a) { vec3 c = (vJ * a.r + vT * a.g + vH * a.b + vS * max(0.0, 1.0 - a.r - a.g - a.b)) * a.a; return mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 0.88) * 0.8 + 0.014; }`

function pictureMaterial(k: PeopleKit): THREE.Material {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaToCoverage: true })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tA: { value: k.area }, tN: { value: k.normal }, uEx: crowdState.excite, uT: crowdState.time })
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEAD} attribute vec4 aP; attribute float aYaw; varying vec2 vU; varying vec3 vF; varying float vBack;`)
      .replace('#include <begin_vertex>', `${MOTION}${PASS}
        vec3 toC = cameraPosition - aP.xyz; toC.y = 0.0; vF = normalize(toC + vec3(1e-4, 0.0, 0.0)); vBack = smoothstep(0.1, -0.35, dot(vF, vec3(sin(aYaw), 0.0, cos(aYaw)))); vec3 rt = vec3(vF.z, 0.0, -vF.x);
        vec3 transformed = aP.xyz + rt * ((position.x * ${PICTURE.w} + lean_ * position.y * 2.0) * aP.w) + vec3(0.0, (position.y * ${PICTURE.h} - ${PICTURE.foot}) * aP.w + hop_, 0.0);
        float row = floor(who.x / 8.0) * 2.0 + step(0.5, cheer_); vU = vec2((mod(who.x, 8.0) + 0.5 + position.x * 0.98) / 8.0, 1.0 - (row + 1.0 - clamp(position.y, 0.006, 0.994)) / 4.0);`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D tA, tN; varying vec2 vU; varying vec3 vF, vJ, vT, vH, vS; varying float vBack; ${DRESS}`)
      .replace('#include <map_fragment>', `vec4 ar = texture2D(tA, vU, -0.5); float al = clamp((ar.a - 0.42) / max(fwidth(ar.a), 0.0001) + 0.5, 0.0, 1.0); if (al < 0.05) discard; vec3 nl = texture2D(tN, vU, -0.5).xyz;
        float bare = max(0.0, 1.0 - ar.r - ar.g - ar.b); ar.rgb = mix(ar.rgb, vec3(0.0, 0.25, 0.1), vBack * step(0.6, bare)); diffuseColor = vec4(dress(vec4(ar.rgb, nl.b * mix(1.0, 0.3, vBack * step(0.6, bare)))), al);`)
      .replace('#include <normal_fragment_maps>', 'vec2 nx = nl.xy * 2.0 - 1.0; float nz = sqrt(max(0.05, 1.0 - dot(nx, nx))); normal = normalize((viewMatrix * vec4(vec3(vF.z, 0.0, -vF.x) * nx.x + vec3(0.0, nx.y + 0.15, 0.0) + vF * nz, 0.0)).xyz);')
  }
  m.customProgramCacheKey = () => 'ne-people-far'
  return m
}
function solidMaterial(): THREE.Material {
  const m = new THREE.MeshLambertMaterial()
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uEx: crowdState.excite, uT: crowdState.time })
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEAD} attribute vec3 _posb; attribute vec4 _area; varying vec4 vA;`)
      .replace('#include <begin_vertex>', `${MOTION}${PASS} vA = _area / 255.0;
        float mix_ = clamp(cheer_ * (0.86 + 0.14 * beat_), 0.0, 1.0); vec3 transformed = mix(position, _posb, mix_); transformed.x += lean_ * transformed.y; transformed.y += hop_;`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vJ, vT, vH, vS; varying vec4 vA; ${DRESS}`).replace('#include <map_fragment>', 'diffuseColor.rgb = dress(vA);')
  }
  m.customProgramCacheKey = () => 'ne-people-near'
  return m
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
  constructor(k: PeopleKit, spots: Spot[], o: { home: Home; near: number }) {
    super()
    this.spots = spots; this.max = o.near; const n = spots.length
    this.who = new Float32Array(n * 4); this.tint = { cJ: new Uint8Array(n * 3), cT: new Uint8Array(n * 3), cH: new Uint8Array(n * 3), cS: new Uint8Array(n * 3) }
    if (!n) return
    this.dress(o.home); this.pictures(k); if (o.near) this.solids(k)
    this.waving(o.home)
  }
  private dress(home: Home) {
    const r = makeRng(this.spots.length + 11), c = new THREE.Color(), put = (a: Uint8Array, i: number, hex: string) => { c.set(hex).offsetHSL(r.range(-0.01, 0.01), 0, r.range(-0.03, 0.03)); a.set([c.r * 255, c.g * 255, c.b * 255], i * 3) }
    let left = 0, mood = 0, fans = false
    this.spots.forEach((s, i) => {
      if (left-- <= 0) { left = r.int(1, 6); mood = r.next(); fans = r.next() < 0.34 }
      this.who.set([r.int(0, 15), Math.min(0.999, Math.max(0, mood + r.range(-0.13, 0.13))), 0, s.lively], i * 4)
      put(this.tint.cJ, i, fans && r.next() < 0.14 ? home.colors[0] : pickOf(JACKETS, r)); put(this.tint.cT, i, pickOf(TROUSERS, r)); put(this.tint.cH, i, fans && r.next() < 0.6 ? home.colors[r.next() < 0.6 ? 0 : 1] : pickOf(HATS, r)); put(this.tint.cS, i, SKINS[Math.min(4, Math.floor(r.next() ** 1.6 * 5))]!)
    })
  }
  private pictures(k: PeopleKit) {
    const g = new THREE.InstancedBufferGeometry(), n = this.spots.length
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, -0.5, 1, 0, 0.5, 1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setIndex([0, 1, 2, 1, 3, 2])
    this.place = new THREE.InstancedBufferAttribute(new Float32Array(this.spots.flatMap((s) => [...s.p, s.s])), 4).setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('aP', this.place); g.setAttribute('aYaw', new THREE.InstancedBufferAttribute(new Float32Array(this.spots.map((s) => s.yaw)), 1)); g.setAttribute('who', new THREE.InstancedBufferAttribute(this.who, 4))
    for (const [name, a] of Object.entries(this.tint)) g.setAttribute(name, new THREE.InstancedBufferAttribute(a, 3, true))
    g.instanceCount = n; const mat = pictureMaterial(k), m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; this.add(m); this.own.push(g, mat)
  }
  private solids(k: PeopleKit) {
    const mat = solidMaterial(); this.own.push(mat)
    this.spots.forEach((s, i) => { const key = keyOf(s.p[0], s.p[2]), l = this.grid.get(key); if (l) l.push(i); else this.grid.set(key, [i]) })
    for (const model of k.models) {
      const g = new THREE.BufferGeometry(); g.index = model.index; for (const [name, a] of Object.entries(model.attributes)) g.setAttribute(name, a)
      g.setAttribute('who', new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4)); for (const name of ['cJ', 'cT', 'cH', 'cS']) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Uint8Array(this.max * 3), 3, true))
      const m = new THREE.InstancedMesh(g, mat, this.max); m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; this.near.push(m); this.add(m); this.own.push(g, m)
    }
  }
  private waving(home: Home) {
    const r = makeRng(this.spots.length + 5), at: Hand[] = []
    this.spots.forEach((s, i) => { if (s.lively > 0.5 && at.length < 150 && r.next() < 0.05) at.push({ p: [s.p[0], s.p[1] + 1.55 * s.s, s.p[2]], cell: r.next() < 0.6 ? home.cell : r.int(0, FLAG_CELLS - 1), mood: this.who[i * 4 + 1]!, size: r.range(0.75, 1.3) }) })
    if (at.length) { const m = handFlags(at); this.add(m); this.own.push(m.geometry, m.material as THREE.Material) }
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
    const s = this.spots[id]!, m = this.near[modelOf(this.who[id * 4]!)]!, k = m.count++
    m.setMatrixAt(k, POSE.m.compose(POSE.p.set(...s.p), POSE.q.setFromAxisAngle(UP, s.yaw), POSE.s.setScalar(s.s)))
    ;(m.geometry.getAttribute('who').array as Float32Array).set(this.who.subarray(id * 4, id * 4 + 4), k * 4)
    for (const [name, a] of Object.entries(this.tint)) (m.geometry.getAttribute(name).array as Uint8Array).set(a.subarray(id * 3, id * 3 + 3), k * 3)
  }
  dispose() { for (const d of this.own) d.dispose() }
}
const UP = new THREE.Vector3(0, 1, 0), POSE = { m: new THREE.Matrix4(), p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() }
const keyOf = (x: number, z: number) => (Math.floor(x / CELL) + 2000) * 5000 + Math.floor(z / CELL) + 2000
const pickOf = (list: string[], r: Rng) => list[r.int(0, list.length - 1)]!

interface Hand { p: V3; cell: number; mood: number; size: number }
let flagSheet: THREE.CanvasTexture | null = null
function flags(): THREE.CanvasTexture {
  if (flagSheet) return flagSheet
  const c = document.createElement('canvas'); c.width = 1024; c.height = 384; const g = c.getContext('2d')!
  NATIONS.forEach((n, i) => drawFlag(g, n.flag, (i % 8) * 128, Math.floor(i / 8) * 128, 128, 128)); flagSheet = new THREE.CanvasTexture(c); flagSheet.colorSpace = THREE.SRGBColorSpace; return flagSheet
}
/** Flags on short sticks, swung from the hand. The first vertices are the stick, the rest is cloth. */
function handFlags(at: Hand[]): THREE.Mesh {
  const cloth = new THREE.PlaneGeometry(1, 1, 7, 3).translate(0.5, 0.5, 0), stick = [-0.012, 0, 0, 0.012, 0, 0, -0.012, 1, 0, 0.012, 1, 0], pos = [...stick, ...Array.from(cloth.getAttribute('position').array)], part = [1, 1, 1, 1, ...Array.from({ length: cloth.getAttribute('position').count }, () => 0)]
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(part, 1)); g.setIndex([0, 1, 2, 1, 3, 2, ...Array.from(cloth.index!.array, (i) => i + 4)])
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(at.flatMap((h) => h.p)), 3)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(at.flatMap((h) => [h.cell, h.mood, h.size])), 3)); g.instanceCount = at.length; cloth.dispose()
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tA: { value: flags() }, uT: crowdState.time, uEx: crowdState.excite, ...air })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float part; attribute vec3 aP, aS; uniform float uT, uEx; varying vec2 vU; varying float vK, vW;' + GLSL_WIND)
      .replace('#include <begin_vertex>', `vec2 wind_ = airAt(aP.xz); float speed_ = length(wind_), k = smoothstep(0.2, 4.0, speed_); vec2 uW = speed_ > 0.01 ? wind_ / speed_ : uFront; float ph = aS.y * 40.0 + aP.x * 3.1, up = smoothstep(0.05, 0.5, uEx * 1.5 - aS.y * 0.6), a = sin(uT * (2.2 + aS.y * 2.0) + ph) * (0.12 + 0.55 * up); vec3 side = vec3(uW.y, 0.0, -uW.x), wind = vec3(uW.x, 0.0, uW.y);
        vec3 pole = normalize(vec3(0.0, 1.0, 0.0) + side * a + wind * (0.05 + 0.2 * k)); float ripple = mix(sin(uT * 4.0 - position.x * 4.5 + ph), sin(uT * 10.0 - position.x * 8.0 + ph), k) * position.x * 0.12; vec3 along = normalize(wind * (0.25 + k) - side * a * 1.4 - vec3(0.0, 0.9 - 0.8 * k, 0.0));
        vec3 transformed = aP + vec3(0.0, (up - 1.0) * 0.35, 0.0) + (part > 0.5 ? pole * position.y * 1.25 + side * position.x : pole * (0.72 + position.y * 0.52) + along * position.x * 0.78 + side * ripple) * aS.z;
        vU = vec2((mod(aS.x, 8.0) + 0.01 + position.x * 0.98) / 8.0, 1.0 - (floor(aS.x / 8.0) + 0.99 - position.y * 0.98) / 3.0); vK = part; vW = ripple;`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tA; varying vec2 vU; varying float vK, vW;').replace('#include <map_fragment>', 'diffuseColor.rgb = vK > 0.5 ? vec3(0.35, 0.27, 0.18) : texture2D(tA, vU).rgb * (0.88 + vW * 2.4);')
  }
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; return mesh
}
