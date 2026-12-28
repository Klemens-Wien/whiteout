import * as THREE from 'three'
import { loadGltf } from '../gltf.ts'
import { ASSET } from '../athlete/assets.ts'
import { makeRng } from '../../sim/rng.ts'
import { smoothstep } from '../../sim/math.ts'
import type { VenueGeo } from './geo.ts'
import type { WorldTex } from './textures.ts'

// atlas cells: [real height, picture height] in metres, see tools/assets/build_nature.py
const CELLS: [number, number][] = [[17, 18.02], [21, 22.26], [13, 13.78], [19, 20.14], [13, 20.8], [11, 17.6]]
let geoCache: Promise<THREE.BufferGeometry[]> | null = null
const loadSpruces = () => (geoCache ??= Promise.all([0, 1, 2, 3].map((i) => loadGltf(ASSET(`models/spruce_${i}.glb`)).then((g) => { let o: THREE.BufferGeometry | null = null; g.scene.traverse((m) => { if ((m as THREE.Mesh).isMesh) o = (m as THREE.Mesh).geometry }); return o! }))))

const BILL_V = /* glsl */ `
  attribute vec4 aP; attribute vec4 aT; varying vec2 vU; varying vec3 vR; varying vec3 vF; varying vec2 vShade;`
const BILL_P = /* glsl */ `
  vec3 toC = cameraPosition - aP.xyz; toC.y = 0.0; vF = normalize(toC + vec3(1e-4, 0.0, 0.0)); vR = vec3(vF.z, 0.0, -vF.x); float hh = aT.y * aP.w;
  vec3 transformed = aP.xyz + vR * position.x * hh * 0.5 * aT.z + vec3(0.0, position.y * hh + aT.w * aP.w, 0.0);`

export class Forest {
  group = new THREE.Group()
  count = 0
  private bill: THREE.Mesh; private aP: THREE.InstancedBufferAttribute
  private near: THREE.InstancedMesh[] = []
  private pos: Float32Array; private kind: Uint8Array; private yaw: Float32Array
  private grid = new Map<number, number[]>()
  private hidden: number[] = []
  private maxNear: number
  private last = new THREE.Vector3(1e9, 0, 0)
  constructor(geo: VenueGeo, tex: WorldTex, spruces: THREE.BufferGeometry[], amount: number, maxNear: number) {
    this.maxNear = maxNear
    const r = makeRng(77), P: number[] = [], T: number[] = [], K: number[] = [], Y: number[] = [], { look } = geo.venue, S = 6.2, R = 900, real = geo.bearing !== null, ox = real ? (geo.bounds.x1 + geo.bounds.x2) / 2 : 0, oz = real ? (geo.bounds.z1 + geo.bounds.z2) / 2 : 0
    for (let z = -R; z < R; z += S) for (let x = -R; x < R; x += S) {
      const q = r.next(), px = ox + x + r.next() * S, pz = oz + z + r.next() * S, rr = Math.hypot(px - ox, pz - oz)
      if (rr > R || q > 0.92) continue
      const cl = geo.clear(px, pz); if (cl < 3.2) continue
      const keep = (cl < 42 ? 0.62 : cl < 130 ? 0.34 : 0.16) * amount; if (q > keep) continue
      const h = geo.height(px, pz); if (geo.lakeY !== null && h < geo.lakeY + 0.8) continue
      if (q > keep * geo.trees(px, pz, h)) continue
      const slope = Math.abs(geo.height(px + 2, pz) - h) + Math.abs(geo.height(px, pz + 2) - h); if (slope > 3) continue
      const birch = r.next() < look.birch, c = birch ? 4 + (r.chance(0.5) ? 1 : 0) : r.int(0, 3), s = r.range(0.62, 1.22) * (cl < 8 ? 0.8 : 1), [H, V] = CELLS[c]!
      P.push(px, h - 0.12, pz, s); T.push(c + (0.5 + 0.49 * (1 - smoothstep(8, 95, cl))), V, r.chance(0.5) ? 1 : -1, H * 0.48 - V / 2); K.push(c); Y.push(r.range(0, 6.28))
    }
    this.count = P.length / 4; this.pos = new Float32Array(P); this.kind = new Uint8Array(K); this.yaw = new Float32Array(Y)
    for (let i = 0; i < this.count; i++) if (this.kind[i]! < 4) { const k = this.key(this.pos[i * 4]!, this.pos[i * 4 + 2]!), l = this.grid.get(k); if (l) l.push(i); else this.grid.set(k, [i]) }
    // --- billboards -----------------------------------------------------------------------------------------
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, -0.5, 1, 0, 0.5, 1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setIndex([0, 1, 2, 1, 3, 2])
    this.aP = new THREE.InstancedBufferAttribute(this.pos.slice(), 4); this.aP.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', this.aP); g.setAttribute('aT', new THREE.InstancedBufferAttribute(new Float32Array(T), 4)); g.instanceCount = this.count
    const patchV = (v: string) => v.replace('#include <common>', '#include <common>' + BILL_V).replace('#include <begin_vertex>', BILL_P + '\n vU = vec2((floor(aT.x) + 0.5 + position.x * 0.985) / 6.0, position.y); vShade = vec2(fract(aP.x * 0.37 + aP.z * 0.71), clamp((fract(aT.x) - 0.5) * 2.04, 0.0, 1.0));')
    const laden = { value: look.laden ?? 0.45 }
    const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaToCoverage: true })
    mat.onBeforeCompile = (s) => {
      s.uniforms.tA = { value: tex.trees }; s.uniforms.tNo = { value: tex.treesN }; s.uniforms.uLaden = laden; s.vertexShader = patchV(s.vertexShader)
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tA, tNo; uniform float uLaden; varying vec2 vU; varying vec3 vR; varying vec3 vF; varying vec2 vShade;')
        .replace('#include <map_fragment>', 'vec4 tc = texture2D(tA, vU, -0.6); float al = clamp((tc.a - 0.42) / max(fwidth(tc.a), 0.0001) + 0.5, 0.0, 1.0); if (al < 0.05) discard; diffuseColor = vec4(pow(tc.rgb, vec3(1.12)) * mix(0.72, 1.12, vShade.x) * mix(0.55, 1.0, smoothstep(0.0, 0.5, vU.y)), al); { float ny = texture2D(tNo, vU).y * 2.0 - 1.0, lum = dot(tc.rgb, vec3(0.33)), k = smoothstep(0.98 - uLaden * 0.72, 1.36 - uLaden * 0.72, ny + (lum - 0.3) * 0.7 + (vShade.x - 0.5) * 0.25) * step(floor(vU.x * 6.0), 3.5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.86, 0.93), k * min(0.96, 0.5 + uLaden * 0.5)); }')
        .replace('#include <normal_fragment_maps>', 'vec3 tn = texture2D(tNo, vU).xyz * 2.0 - 1.0; normal = normalize((viewMatrix * vec4(vR * tn.x + vec3(0.0, tn.y + 0.25, 0.0) + vF * max(tn.z, 0.15), 0.0)).xyz);')
        .replace('#include <opaque_fragment>', 'outgoingLight *= mix(1.0, mix(0.05, 1.0, vShade.y), uAtm[3].z);\n#include <opaque_fragment>')
    }
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide })
    depth.onBeforeCompile = (s) => {
      s.uniforms.tA = { value: tex.trees }; s.vertexShader = patchV(s.vertexShader)
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tA; varying vec2 vU;').replace('#include <map_fragment>', 'if (texture2D(tA, vU).a < 0.4) discard;')
    }
    this.bill = new THREE.Mesh(g, mat); this.bill.customDepthMaterial = depth; this.bill.castShadow = true; this.bill.frustumCulled = false; this.group.add(this.bill)
    // --- full trees close to the camera ------------------------------------------------------------------------
    if (maxNear > 0) {
      const nm = new THREE.MeshLambertMaterial({ map: tex.branch, alphaTest: 0.42, side: THREE.DoubleSide, color: '#dfe6e2' })
      nm.onBeforeCompile = (s) => { s.uniforms.uLaden = laden; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLaden;').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;').replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = pow(diffuseColor.rgb, vec3(1.12)); { float ny = (vec4(normalize(vNormal), 0.0) * viewMatrix).y, k = smoothstep(1.05 - uLaden * 0.8, 1.45 - uLaden * 0.8, ny + (dot(diffuseColor.rgb, vec3(0.33)) - 0.2) * 1.2); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.88, 0.95), k * min(0.96, 0.5 + uLaden * 0.5)); }') }
      spruces.forEach((sg) => { const m = new THREE.InstancedMesh(sg, nm, maxNear); m.count = 0; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; this.near.push(m); this.group.add(m) })
    }
  }
  private key(x: number, z: number) { return (Math.floor(x / 24) + 200) * 1000 + Math.floor(z / 24) + 200 }
  /** Swaps billboards for real branch geometry around the camera. */
  update(cam: THREE.Vector3) {
    if (!this.maxNear || cam.distanceToSquared(this.last) < 9) return
    this.last.copy(cam)
    const a = this.aP.array as Float32Array; for (const i of this.hidden) a[i * 4 + 3] = this.pos[i * 4 + 3]!; const before = this.hidden; this.hidden = []
    const cand: [number, number][] = [], ci = Math.floor(cam.x / 24), cj = Math.floor(cam.z / 24)
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const id of this.grid.get((ci + i + 200) * 1000 + cj + j + 200) ?? []) { const d = (this.pos[id * 4]! - cam.x) ** 2 + (this.pos[id * 4 + 2]! - cam.z) ** 2 + ((this.pos[id * 4 + 1]! + 8 - cam.y) * 0.8) ** 2; if (d < 44 * 44) cand.push([d, id]) }
    cand.sort((p, q) => p[0] - q[0]); const n = [0, 0, 0, 0], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), U = new THREE.Vector3(0, 1, 0)
    for (const [, id] of cand.slice(0, this.maxNear * 2)) { const k = this.kind[id]!, m = this.near[k]!; if (n[k]! >= this.maxNear) continue; const s = this.pos[id * 4 + 3]!; M.compose(new THREE.Vector3(this.pos[id * 4], this.pos[id * 4 + 1], this.pos[id * 4 + 2]), Q.setFromAxisAngle(U, this.yaw[id]!), new THREE.Vector3(s, s, s)); m.setMatrixAt(n[k]!++, M); this.hidden.push(id); a[id * 4 + 3] = 0 }
    this.near.forEach((m, k) => { m.count = n[k]!; m.instanceMatrix.needsUpdate = true })
    this.aP.clearUpdateRanges(); const all = [...before, ...this.hidden]; if (all.length) { const lo = Math.min(...all), hi = Math.max(...all); this.aP.addUpdateRange(lo * 4, (hi - lo + 1) * 4); this.aP.needsUpdate = true }
  }
  dispose() { this.bill.geometry.dispose(); (this.bill.material as THREE.Material).dispose(); this.bill.customDepthMaterial?.dispose(); this.near.forEach((m) => m.dispose()) }
}
export async function makeForest(geo: VenueGeo, tex: WorldTex, amount: number, maxNear: number) { return new Forest(geo, tex, maxNear > 0 ? await loadSpruces() : [], amount, maxNear) }
