import * as THREE from 'three'
import type { VenueGeo } from './geo.ts'
import type { Ground } from './terrain.ts'
import { PLANTS, branchMaterial, impostorMaterials, loadModel, woodsOf } from './plants.ts'
import { plant, type Planting } from './planting.ts'
import { Rocks } from './rocks.ts'
import type { WorldTex } from './textures.ts'
import type { Particles } from './particles.ts'
import { windAt } from './windField.ts'
import { clamp } from '../../sim/math.ts'

/** Limits for real branches: trees in total and how far they reach. */
const REACH = 46, LOW_REACH = 24, CELL = 24, isLow = (k: number) => PLANTS[k]![1] < 4
interface Near { mesh: THREE.InstancedMesh; kind: number }

export class Forest {
  group = new THREE.Group()
  count = 0
  private bill: THREE.Mesh; private aP: THREE.InstancedBufferAttribute
  private near: Near[] = []
  private p: Planting
  private grid = new Map<number, number[]>()
  private hidden: number[] = []
  private maxNear: number
  private last = new THREE.Vector3(1e9, 0, 0)
  private rocks: Rocks | null = null
  private laden: number; private wind = new THREE.Vector3()
  constructor(geo: VenueGeo, tex: WorldTex, o: { models: [number, THREE.BufferGeometry][]; rocks: THREE.BufferGeometry[]; amount: number; maxNear: number; ground: Ground }) {
    const laden = this.laden = geo.venue.look.laden ?? 0.6, p = (this.p = plant(geo, o.amount, o.ground)); this.maxNear = o.maxNear; this.count = p.kind.length
    const has = new Set(o.models.map(([k]) => k))
    for (let i = 0; i < this.count; i++) if (has.has(p.kind[i]!)) { const k = this.key(p.pos[i * 4]!, p.pos[i * 4 + 2]!), l = this.grid.get(k); if (l) l.push(i); else this.grid.set(k, [i]) }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, -0.5, 1, 0, 0.5, 1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setIndex([0, 1, 2, 1, 3, 2])
    this.aP = new THREE.InstancedBufferAttribute(new Float32Array(p.pos), 4); this.aP.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', this.aP); g.setAttribute('aT', new THREE.InstancedBufferAttribute(new Float32Array(p.look), 4)); g.instanceCount = this.count
    const [mat, depth] = impostorMaterials(tex, laden); this.bill = new THREE.Mesh(g, mat); this.bill.customDepthMaterial = depth; this.bill.castShadow = true; this.bill.frustumCulled = false; this.group.add(this.bill)
    if (o.models.length) {
      for (const [kind, geometry] of o.models) { const m = new THREE.InstancedMesh(geometry, branchMaterial(tex, laden, PLANTS[kind]![1]), o.maxNear); m.count = 0; m.visible = false; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.near.push({ mesh: m, kind }); this.group.add(m) }
    }
    if (o.rocks.length && p.rocks.length) { this.rocks = new Rocks(p.rocks, o.rocks, { geo, tex }); this.group.add(this.rocks) }
  }
  private key(x: number, z: number) { return (Math.floor(x / CELL) + 200) * 1000 + Math.floor(z / CELL) + 200 }
  private around(cam: THREE.Vector3): [number, number][] {
    const out: [number, number][] = [], ci = Math.floor(cam.x / CELL), cj = Math.floor(cam.z / CELL), { pos, kind } = this.p
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const id of this.grid.get((ci + i + 200) * 1000 + cj + j + 200) ?? []) {
      const reach = isLow(kind[id]!) ? LOW_REACH : REACH, d = (pos[id * 4]! - cam.x) ** 2 + (pos[id * 4 + 2]! - cam.z) ** 2 + (Math.max(0, cam.y - pos[id * 4 + 1]! - 14) * 1.2) ** 2; if (d < reach * reach) out.push([d, id])
    }
    return out.sort((p, q) => p[0] - q[0])
  }
  /** Swaps pictures for real branches around the camera. */
  update(cam: THREE.Vector3) {
    if (!this.maxNear || cam.distanceToSquared(this.last) < 9) return
    this.last.copy(cam)
    const { pos, kind, yaw } = this.p, a = this.aP.array as Float32Array, before = this.hidden; for (const i of before) a[i * 4 + 3] = pos[i * 4 + 3]!; this.hidden = []
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), U = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), size = new THREE.Vector3(), slot = new Map(this.near.map((n) => [n.kind, n.mesh])); let trees = 0, low = 0
    for (const n of this.near) n.mesh.count = 0
    for (const [, id] of this.around(cam)) {
      const k = kind[id]!, m = slot.get(k)!, small = isLow(k); if (m.count >= this.maxNear || (small ? low : trees) >= this.maxNear) continue
      if (small) low++; else trees++
      const s = pos[id * 4 + 3]!; m.setMatrixAt(m.count++, M.compose(at.set(pos[id * 4]!, pos[id * 4 + 1]! + 0.02 * PLANTS[k]![1] * s, pos[id * 4 + 2]!), Q.setFromAxisAngle(U, yaw[id]!), size.setScalar(s))); this.hidden.push(id); a[id * 4 + 3] = 0
    }
    for (const { mesh } of this.near) { mesh.visible = mesh.count > 0; if (mesh.visible) mesh.instanceMatrix.needsUpdate = true }
    this.aP.clearUpdateRanges(); const all = [...before, ...this.hidden]; if (all.length) { const lo = Math.min(...all), hi = Math.max(...all); this.aP.addUpdateRange(lo * 4, (hi - lo + 1) * 4); this.aP.needsUpdate = true }
  }
  /** Strong gusts shake snow from the branches of the trees around the camera. */
  shed(dt: number, powder: Particles) {
    if (!this.hidden.length || this.laden < 0.3 || Math.random() > dt * 14) return
    const { pos, kind } = this.p, id = this.hidden[Math.floor(Math.random() * this.hidden.length)]!, high = PLANTS[kind[id]!]![1] * pos[id * 4 + 3]!, x = pos[id * 4]!, z = pos[id * 4 + 2]!, w = windAt(x, z, this.wind), speed = Math.hypot(w.x, w.z)
    if (high < 3 || Math.random() > clamp((speed - 1.8) / 3, 0, 1) * this.laden) return
    const up = 0.25 + 0.6 * Math.random(), out = high * 0.13 * (1 - up), turn = Math.random() * 6.283; powder.emit(x + Math.sin(turn) * out, pos[id * 4 + 1]! + high * up, z + Math.cos(turn) * out, w.x * 0.4, -0.5, w.z * 0.4, 1.3, 5 + 6 * Math.random(), 0.8)
  }
  dispose() { this.bill.geometry.dispose(); (this.bill.material as THREE.Material).dispose(); this.bill.customDepthMaterial?.dispose(); this.near.forEach(({ mesh }) => { mesh.dispose(); (mesh.material as THREE.Material).dispose() }); this.rocks?.dispose() }
}
/** Loads only the plants that grow at this venue. maxNear = 0 keeps to pictures. */
export async function makeForest(geo: VenueGeo, tex: WorldTex, o: { amount: number; maxNear: number; ground: Ground }) {
  const { look } = geo.venue, { maxNear } = o, w = woodsOf(look), kinds = maxNear ? [...new Set([...w.trees, ...w.young, ...w.low].map(([k]) => k).concat(look.birch > 0.1 ? [8, 9] : []))] : []
  const [models, rocks] = await Promise.all([Promise.all(kinds.map(async (k) => [k, await loadModel(PLANTS[k]![0])] as [number, THREE.BufferGeometry])), Promise.all((maxNear ? ['rock_0', 'rock_1', 'rock_2'] : ['rock_2']).map(loadModel))])
  return new Forest(geo, tex, { models, rocks, ...o })
}
