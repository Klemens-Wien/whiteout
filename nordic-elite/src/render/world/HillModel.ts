import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Builder, CLEARED, type V3 } from './Builder.ts'
import { landHalf, type PlacedHill, type VenueGeo } from './geo.ts'
import { groomedMaterial } from './groomed.ts'
import { buildArena } from './hill/arena.ts'
import { designOf } from './hill/designs.ts'
import { buildIncline, buildInrun, buildPiers } from './hill/inrun.ts'
import { JUDGES, buildJudges } from './hill/judges.ts'
import { buildRopeway } from './hill/ropeway.ts'
import { SIDES, edge, inrunTop, stations, type HillSite, type Seat, type Sign } from './hill/site.ts'
import { buildSlope, landing, slopeBoards } from './hill/slope.ts'
import { buildTable } from './hill/table.ts'
import { buildTower } from './hill/tower.ts'
import { buildTrack } from './hill/track.ts'
import { Veil } from './hill/veil.ts'
import { nameTexture, numberBoards, numberTexture } from './signs.ts'
import { VideoWall } from './videoWall.ts'
import type { WorldTex } from './textures.ts'

export type { Seat } from './hill/site.ts'
export interface HillContext { geo: VenueGeo; tex: WorldTex; structure: THREE.Material; banner: THREE.Material; veil: THREE.Material; accent: string; main: boolean }
const steel = { metal: 0.45, rough: 0.5 }, WALL = { w: 15, h: 8.44, yaw: 0.5 }

/** A complete jumping hill in its own frame: origin = take-off edge, +z = flight direction, +x = athlete's left. The parts live in ./hill. */
export class HillModel extends THREE.Group {
  readonly placed: PlacedHill
  /** Side of the judges' tower, away from a neighbouring hill: +1 = athlete's left. */
  side: 1 | -1 = 1
  seats: Seat[]; coaches: Seat[]; flags: { p: V3; h: number }[]; lamps: V3[]
  wall: VideoWall | null = null
  private snow: ReturnType<typeof groomedMaterial>
  private gate = new THREE.Group()
  private posts = new THREE.Group()
  private lights: THREE.MeshStandardMaterial[] = []
  private own: { dispose(): void }[] = []
  constructor(p: PlacedHill, cx: HillContext) {
    super()
    this.placed = p; this.position.set(p.x0, p.y0, p.z0); this.rotation.y = p.yaw ?? 0
    const site = this.site(p, cx), { hill, spec } = p; this.seats = site.seats; this.coaches = site.coaches; this.flags = site.flags; this.lamps = site.lamps
    this.snow = groomedMaterial(cx.tex, 'hill'); this.snow.u.uK.value = spec.k; this.snow.u.uHS.value = spec.hs; this.snow.u.uStop.value = hill.landDist(hill.xEnd - 22); this.snow.u.uHalf.value = spec.trackWidth * 0.52; this.own.push(this.snow)
    this.put(landing(site), this.snow); this.put(numberBoards(this.distances(site)), this.numbers(site))
    const track = buildTrack([...stations(site, 0, 45, 1.5), ...stations(site, 45, inrunTop(site), 2.5).slice(1)], cx.tex); this.add(track); this.own.push(track.geometry, track.material as THREE.Material)
    buildInrun(site); buildPiers(site); buildIncline(site); buildTower(site); buildJudges(site); buildSlope(site); buildRopeway(site)
    const boards = [...buildTable(site), ...slopeBoards(site), ...buildArena(site)]; this.put(mergeGeometries(boards)!, cx.banner); boards.forEach((b) => b.dispose())
    if (cx.main) this.screen(site)
    site.signs.forEach((sign) => this.letter(site.design, sign))
    for (const mesh of [site.B.build(cx.structure), site.veil.build(cx.veil)]) if (mesh) { this.add(mesh); this.own.push(mesh.geometry) }
    this.buildGate(cx); this.setGate(hill.gateDist(spec.baseGate))
  }
  private put(g: THREE.BufferGeometry, m: THREE.Material) { const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; this.add(mesh); this.own.push(g) }
  private site(p: PlacedHill, cx: HillContext): HillSite {
    const co = p.cos ?? 1, si = p.sin ?? 0, world = (x: number, z: number): [number, number] => [p.x0 + x * co + z * si, p.z0 - x * si + z * co]
    const blocked = (x: number, z: number, margin = 5) => { const [wx, wz] = world(x, z); return cx.geo.hills.some((o) => { if (o === p) return false; const dx = wx - o.x0, dz = wz - o.z0, a = dx * (o.cos ?? 1) - dz * (o.sin ?? 0), b = dx * (o.sin ?? 0) + dz * (o.cos ?? 1); return b > -o.topU - 5 && b < o.hill.xEnd + 8 && Math.abs(a) < (b > -8 && b < 18 ? 15 : b > 0 ? landHalf(o, Math.min(b, o.hill.xEnd)) : 4) + margin }) }
    const design = designOf(cx.geo.venue.id, p.spec.tower, cx.main)
    this.side = blocked(landHalf(p, p.hill.xK) + JUDGES, p.hill.xK * 0.76, 9) || (cx.geo.hills.length < 2 && design.judgesRight) ? -1 : 1
    return { p, hill: p.hill, spec: p.spec, design, judges: design.judgesOn === 'each' || !cx.main || cx.geo.hills.length < 2, accent: cx.accent, B: new Builder(), veil: new Veil(), side: this.side, main: cx.main, ground: (x, z) => cx.geo.height(...world(x, z)) - p.y0, blocked, seats: [], coaches: [], flags: [], lamps: [], signs: [] }
  }
  /** Values on the distance boards: every ten metres from 60 % of the K-point. */
  private values(site: HillSite): number[] { const first = Math.ceil((site.spec.k * 0.6) / 10) * 10; return Array.from({ length: Math.floor((site.spec.hs + 12 - first) / 10) + 1 }, (_, i) => first + i * 10) }
  private numbers(site: HillSite): THREE.Material { const map = numberTexture(this.values(site)), m = new THREE.MeshStandardMaterial({ map, roughness: 0.6 }); this.own.push(map, m); return m }
  private distances(site: HillSite): Parameters<typeof numberBoards>[0] {
    return this.values(site).flatMap((d, i) => SIDES.flatMap((s) => {
      const e = edge(site, site.hill.xAtDist(d), s, 1.15), post: V3 = [e[0], e[1] + 1.5, e[2]]; site.B.beam(e, post, 0.07, 0.07, '#565d66', steel)
      return [{ i, p: [e[0], e[1] + 0.9, e[2] + 0.05] as V3, yaw: 0, w: 1.15, h: 0.8 }, { i, p: [e[0], e[1] + 0.9, e[2] - 0.05] as V3, yaw: Math.PI, w: 1.15, h: 0.8 }]
    }))
  }
  /** Lettering on the start tower, lit at night. */
  private letter({ sign: text, signPaint }: HillSite['design'], sign: Sign) {
    const map = nameTexture(text, ...signPaint), m = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.35, roughness: 0.5 }), g = new THREE.PlaneGeometry(sign.w, sign.w / 8)
    const mesh = new THREE.Mesh(g, m); mesh.position.set(...sign.p); mesh.rotation.y = sign.yaw; if (sign.upright) mesh.rotation.z = Math.PI / 2; this.add(mesh); this.own.push(map, m, g)
  }
  /** Big screen on two lattice legs beside the lower slope. */
  private screen(site: HillSite) {
    const { hill, side, B } = site, z = hill.xU - 16, x = side * (landHalf(site.p, hill.xU - 8) + 21), y = Math.max(hill.landY(z), site.ground(x, z)) + 9.5, yaw = -side * WALL.yaw
    this.wall = new VideoWall(WALL.w, WALL.h); this.wall.mesh.position.set(x, y, z); this.wall.mesh.rotation.y = yaw; this.add(this.wall.mesh)
    B.within([x, y, z], yaw, () => {
      B.box([0, 0, -0.3], [WALL.w + 0.5, WALL.h + 0.5, 0.45], '#1c2126', { rough: 0.5 }); B.box([0, WALL.h / 2 + 0.75, -0.2], [WALL.w + 0.5, 1, 0.3], site.accent, { rough: 0.4 })
      for (const s of SIDES) { B.truss([s * 5, -WALL.h / 2 - 9, -1.4], [s * 5, WALL.h / 2 + 0.6, -1.4], 1.3, '#8a939b', 0, 0.12); B.beam([s * 5, -WALL.h / 2 - 8, -5.4], [s * 5, WALL.h / 4, -2], 0.22, 0.22, '#8a939b', steel) }
      B.box([0, -WALL.h / 2 - 0.5, -0.9], [WALL.w, 0.1, 1.2], '#98a0a7', { ...steel, glow: CLEARED }); for (const h of [-3, 0, 3]) B.beam([-5, h, -1.4], [5, h, -1.4], 0.14, 0.14, '#8a939b', steel)
    })
  }
  private buildGate(cx: HillContext) {
    const B = new Builder(), P = new Builder(); B.beam([-1.75, 0.42, 0], [1.75, 0.42, 0], 0.2, 0.08, '#d9a441', { rough: 0.5, kind: 6 }); B.beam([-1.75, 0.35, 0], [1.75, 0.35, 0], 0.1, 0.07, '#aab2b9', steel)
    for (const s of SIDES) { B.box([s * 1.62, 0.2, 0], [0.12, 0.44, 0.3], '#59616a', steel); P.beam([s * 2.45, -0.4, 5], [s * 2.45, 2.1, 5], 0.09, 0.09, '#3a4047', { ...steel, round: 8 }); P.box([s * 2.45, 2.1, 5], [0.34, 1.0, 0.2], '#14181c', { rough: 0.4 }) }
    for (const [group, b] of [[this.gate, B], [this.posts, P]] as const) { const m = b.build(cx.structure); if (m) { group.add(m); this.own.push(m.geometry) } }
    for (const [i, c] of ['#ff2a1e', '#ffb01e', '#2bff63'].entries()) {
      const lens = new THREE.MeshStandardMaterial({ color: '#111', emissive: c, emissiveIntensity: 0.05 }), g = new THREE.CircleGeometry(0.12, 18); this.lights.push(lens); this.own.push(lens, g)
      for (const s of SIDES) { const o = new THREE.Mesh(g, lens); o.position.set(s * 2.45, 2.42 - i * 0.31, 4.89); o.rotation.y = Math.PI; this.posts.add(o) }
    }
    this.gate.add(this.posts); this.add(this.gate)
  }
  setGate(dist: number) { const r = this.placed.hill.inrun(dist); this.gate.position.set(0, r.y, r.x - 0.12); this.posts.position.y = this.placed.hill.inrun(dist - 5).y - r.y }
  setLight(n: 0 | 1 | 2) { this.lights.forEach((l, i) => { l.emissiveIntensity = i === n ? 3.2 : 0.05 }) }
  setBeat(d: number) { this.snow.u.uBeat.value = d }
  dispose() { for (const o of this.own) o.dispose(); this.wall?.dispose() }
}
