import * as THREE from 'three'
import type { Venue } from '../../data/venues.ts'
import type { Conditions } from '../../sim/wind.ts'
import { bounce } from '../athlete/materials.ts'
import { installGrade } from '../grade.ts'
import { installAtmosphere } from './air.ts'
import { applyAtmosphere, driftClouds, makeAtmosphere, type Atmosphere } from './atmosphere.ts'
import { bakeSky } from './sky/bake.ts'
import { buildGlow, structureMaterial } from './structure.ts'
import { buildFlags, crowdState } from './crowd.ts'
import { LightBeams, type Beam } from './beams.ts'
import { DriftSnow } from './drift.ts'
import { SnowMarks } from './marks.ts'
import { frost } from '../athlete/frost.ts'
import { air, setLooseness, setWind, stepWind, windAt } from './windField.ts'
import { People, loadPeople, type PeopleKit, type Spot } from './people.ts'
import { takePictures } from './crowdPictures.ts'
import { CourseModel } from './CourseModel.ts'
import { makeForest, type Forest } from './forest.ts'
import { loadModel } from './plants.ts'
import { buildGeo, type VenueGeo } from './geo.ts'
import { HillModel, type Seat } from './HillModel.ts'
import { bannerMaterial } from './signs.ts'
import { REAL } from '../../data/sites.ts'
import { NATIONS, nationByCode } from '../../data/nations.ts'
import { clamp } from '../../sim/math.ts'
import { makeRng } from '../../sim/rng.ts'
import { veilMaterial } from './hill/veil.ts'
import { buildHouses } from './houses.ts'
import { buildRealGeo, sunAt, type Part } from './realgeo.ts'
import { buildTerrain, type Ground, type Terrain } from './terrain.ts'
import { loadHeightMap, loadSite, loadWorldTex, type WorldTex } from './textures.ts'
import { BREATH, POWDER, Particles, SNOW_DUST } from './particles.ts'
import type { Board, VideoWall } from './videoWall.ts'
import { SnowVeil, Snowfall, glowPoints } from './weather.ts'

/** `lod`: metres up to which an athlete is shown in full and in medium detail, `close`: how many may be in full detail at once. */
export interface Quality { id: 'low' | 'medium' | 'high' | 'ultra'; dpr: number; shadow: number; forest: number; nearTrees: number; terrain: number; crowd: number; people: number; sky: number; flakes: number; post: boolean; lod: [number, number]; close: number; chunks: number; feed: [height: number, every: number] | null; dust: number; veils: number; marks: number }
export const QUALITY: Record<Quality['id'], Quality> = {
  low: { id: 'low', dpr: 1, shadow: 1024, forest: 0.45, nearTrees: 0, terrain: 7.5, crowd: 0.3, people: 0, sky: 256, flakes: 1400, post: false, lod: [7, 26], close: 4, chunks: 0, feed: null, dust: 360, veils: 0, marks: 0 },
  medium: { id: 'medium', dpr: 1.5, shadow: 1536, forest: 0.75, nearTrees: 14, terrain: 5.5, crowd: 0.55, people: 22, sky: 512, flakes: 3600, post: false, lod: [12, 40], close: 8, chunks: 2500, feed: null, dust: 800, veils: 26, marks: 1024 },
  high: { id: 'high', dpr: 2, shadow: 2048, forest: 1, nearTrees: 26, terrain: 4.2, crowd: 0.85, people: 60, sky: 1024, flakes: 6000, post: true, lod: [20, 60], close: 16, chunks: 6000, feed: [288, 4], dust: 1500, veils: 46, marks: 2048 },
  ultra: { id: 'ultra', dpr: 2, shadow: 4096, forest: 1.3, nearTrees: 60, terrain: 3.2, crowd: 1, people: 140, sky: 1536, flakes: 10000, post: true, lod: [34, 90], close: 30, chunks: 12000, feed: [432, 2], dust: 2400, veils: 80, marks: 2048 },
}

/** Everything that stands in a venue. Built once, conditions can change without rebuilding. */
export class VenueScene {
  scene = new THREE.Scene()
  geo: VenueGeo
  hills: HillModel[] = []
  course: CourseModel | null = null
  /** Which facility this scene shows. */
  part: Part
  forest: Forest
  people: People
  sun = new THREE.DirectionalLight()
  fill = new THREE.DirectionalLight()
  /** Direction of a soft camera lamp for portraits, or none. */
  portrait: THREE.Vector3 | null = null
  private own = { color: new THREE.Color(), intensity: 0 }
  atm!: Atmosphere
  conditions!: Conditions
  spray: Particles
  breath = new Particles(120, BREATH)
  snow: Snowfall
  veil = new SnowVeil()
  /** Tracks of skis and poles, missing on the lowest level. */
  marks: SnowMarks | null = null
  private powder: Particles; private drift: DriftSnow; private blowing = new THREE.Vector3(); private low = new THREE.Vector3(); private right = new THREE.Vector3()
  private sky: ReturnType<typeof bakeSky> | null = null
  private halos: THREE.Points; private beams: LightBeams
  private lake: THREE.Mesh | null = null
  private r: THREE.WebGLRenderer; q: Quality
  private disposables: { dispose(): void }[] = []
  static async load(r: THREE.WebGLRenderer, venue: Venue, cond: Conditions, q: Quality, part: Part = 'race', progress: (f: number) => void = () => {}): Promise<VenueScene> {
    installAtmosphere(); installGrade()
    const pause = () => new Promise<void>((ok) => setTimeout(ok))
    const real = venue.real ? REAL[venue.id]! : null
    const [tex, geo] = await Promise.all([loadWorldTex(), real ? loadSite(real[part].site).then((m) => buildRealGeo(venue, part, m)) : loadHeightMap(venue.look.mountains).then((m) => buildGeo(venue, m))]); progress(0.3); await pause()
    const terrain = buildTerrain(geo, tex, q.terrain), [forest, clod, people] = await Promise.all([makeForest(geo, tex, { amount: q.forest, maxNear: q.nearTrees, ground: terrain.ground }), loadModel('clod_0'), loadPeople()]); progress(0.6); await pause()
    const v = new VenueScene(r, geo, tex, { terrain, forest, clod, people }, q); progress(0.9); await pause()
    v.setConditions(cond); return v
  }
  private constructor(r: THREE.WebGLRenderer, geo: VenueGeo, tex: WorldTex, { terrain: t, forest, clod, people }: { terrain: Terrain; forest: Forest; clod: THREE.BufferGeometry; people: PeopleKit }, q: Quality) {
    this.r = r; this.q = q; this.geo = geo; this.part = geo.part; this.forest = forest; const s = this.scene, { look } = geo.venue
    s.fog = new THREE.Fog('#fff', 1, 2)
    s.add(t.near, t.far, forest.group); this.disposables.push(t.near.geometry, t.far.geometry, t.mat, forest)
    const structure = structureMaterial(tex.rock), banner = bannerMaterial(), veil = veilMaterial(); this.disposables.push(structure, banner, veil)
    geo.hills.forEach((p, i) => { const h = new HillModel(p, { geo, tex, structure, banner, veil, accent: look.accent, main: i === 0 }); this.hills.push(h); s.add(h) })
    if (geo.stadium) { this.course = new CourseModel(geo, { tex, structure, banner, accent: look.accent, lamps: true, chunks: q.chunks, clod }); s.add(this.course) }
    const houses = buildHouses(geo); if (houses) { s.add(houses); this.disposables.push(houses.geometry, houses.material as THREE.Material) }
    const host = nationByCode(geo.venue.nation); this.people = new People(people, this.audience(t.ground), { home: { colors: [host.kit.primary, host.kit.secondary], cell: NATIONS.indexOf(host) }, near: q.people, pictures: takePictures(r, people, q.post ? 96 : 64) }); s.add(this.people); this.disposables.push(this.people)
    const world = (h: HillModel, p: [number, number, number]) => new THREE.Vector3(...p).applyEuler(h.rotation).add(h.position).toArray() as [number, number, number]
    const flags = buildFlags([...(this.course?.flags ?? []), ...this.hills.flatMap((h) => h.flags.map((f) => ({ p: world(h, f.p), cell: 22, w: 1.15, h: 0.62 })))], look.accent); s.add(flags); this.disposables.push(flags.geometry)
    this.halos = glowPoints([...(this.course?.lamps ?? []), ...this.hills.flatMap((h) => h.lamps.map((l) => world(h, l)))], 9, '#ffe9c4'); this.beams = new LightBeams(this.masts(world)); s.add(this.halos, this.beams); this.disposables.push(this.beams)
    if (geo.lakeY !== null) { const g = new THREE.CircleGeometry(900, 48).rotateX(-Math.PI / 2); this.lake = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#dfe8f0', roughness: 0.42, normalMap: tex.snow, normalScale: new THREE.Vector2(0.12, 0.12) })); this.lake.position.set(60, geo.lakeY, 620); const uv = g.attributes.uv!; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 60, uv.getY(i) * 60); s.add(this.lake); this.disposables.push(g) }
    this.sun.castShadow = q.shadow > 0; this.sun.shadow.mapSize.set(q.shadow, q.shadow); this.sun.shadow.normalBias = 0.05; this.sun.shadow.bias = -0.0006; const c = this.sun.shadow.camera; c.near = 1; c.far = 420
    s.add(this.sun, this.sun.target, this.fill, this.fill.target)
    this.snow = new Snowfall(q.flakes); this.spray = new Particles(q.dust, SNOW_DUST); this.powder = new Particles(Math.round(q.dust * 0.4), POWDER); this.drift = new DriftSnow(q.veils, { geo, ground: t.ground, noise: tex.snow }); s.add(this.snow, this.veil, this.spray, this.breath, this.powder, this.drift); this.disposables.push(this.veil, this.drift)
    if (q.marks) this.disposables.push(this.marks = new SnowMarks(q.marks, geo.part === 'race' ? 40 : 72))
  }
  /** Every flood mast with the place that it lights: the middle of the slope or the nearest stretch of the trail. */
  private masts(world: (h: HillModel, p: [number, number, number]) => [number, number, number]): Beam[] {
    const slope = this.hills.flatMap((h) => h.lamps.map((l): Beam => { const z = l[2] + 8, hill = h.placed.hill; return [new THREE.Vector3(...world(h, l)), new THREE.Vector3(...world(h, [0, z > 0 ? hill.landY(z) : hill.inrun(-z).y, z]))] }))
    const trail = (this.course?.lamps ?? []).map((l): Beam => { const c = this.geo.courses[0]!; let best = 1e9, to = new THREE.Vector3(l[0], l[1] - 18, l[2]); for (let s = 0; s < c.length; s += 6) { const p = c.pos(s, 0), d = Math.hypot(p.x - l[0], p.z - l[2]); if (d < best) { best = d; to = new THREE.Vector3(p.x, p.h, p.z) } } return [new THREE.Vector3(...l), to] })
    return [...slope, ...trail]
  }
  get walls(): VideoWall[] { return [this.course?.wall, ...this.hills.map((h) => h.wall)].filter((w) => !!w) }
  /** Puts a board on every big screen of the venue. */
  announce(b: Board) { for (const w of this.walls) w.show(b) }
  private audience(ground: Ground): Spot[] {
    const r = makeRng(77), out: Spot[] = [], at = new THREE.Vector3(), { crowd } = this.q
    const take = (seats: Seat[], o: { fill: number; lively: number; hill?: HillModel }) => { for (const s of seats) if (r.next() < o.fill) { at.set(s.p[0] + r.range(-0.1, 0.1), s.p[1], s.p[2] + r.range(-0.1, 0.1)); if (o.hill) at.applyEuler(o.hill.rotation).add(o.hill.position); if (s.snow) at.y = ground(at.x, at.z) - 0.02; out.push({ p: [at.x, at.y, at.z], yaw: s.yaw + (o.hill?.rotation.y ?? 0) + r.range(-0.25, 0.25), s: s.s * r.range(0.95, 1.04), lively: o.lively }) } }
    this.hills.forEach((hill, i) => { take(hill.seats, { fill: crowd * (i ? 0.35 : 1), lively: 1, hill }); take(hill.coaches, { fill: 0.9, lively: 0.25, hill }) })
    if (this.course) take(this.course.seats, { fill: crowd, lively: 1 })
    return out
  }
  setConditions(c: Conditions) {
    this.conditions = c; const { geo } = this, day = geo.venue.real?.day, sun = day === undefined || geo.bearing === null ? undefined : sunAt(geo.lat, day, c.hour), a = this.atm = makeAtmosphere(geo.venue.look, c, sun && { az: geo.bearing! - sun.az, el: sun.el }); a.fogBase = -10
    applyAtmosphere(a); this.sky?.dispose(); this.sky = bakeSky(this.r, a, this.q.sky, c.hour + Math.round(c.tempC * 7) + 50)
    this.scene.background = this.sky.background; this.scene.environment = this.sky.env; this.scene.environmentIntensity = a.env
    const { key } = a; this.sun.color.copy(key?.color ?? a.sunColor); this.sun.intensity = key?.intensity ?? a.sunIntensity; if (key) this.fill.color.copy(a.sunColor); else this.fill.color.set('#9fc0ff'); this.fill.intensity = key ? a.sunIntensity : a.night ? 0.55 : 0; this.own.color.copy(this.fill.color); this.own.intensity = this.fill.intensity
    buildGlow.value = a.lamps; this.halos.visible = a.flood; (this.halos.material as THREE.PointsMaterial).opacity = a.night ? 0.5 : 0.25; this.beams.show(a.flood ? clamp(a.fog * 130 + a.snowfall * 0.3 + a.night * 0.12 + (a.dim ?? 0) * 0.1, 0, 0.85) : 0, a.exposure)
    bounce.value.copy(a.ground).multiplyScalar(a.night ? 0.16 : 0.2)
    const white = new THREE.Color('#ffffff'), dust = a.ground.clone().lerp(white, 0.5).lerp(a.sunColor, 0.4 * a.sunlight).multiplyScalar((a.night ? 1.1 : 1.9) / a.exposure), flake = a.ground.clone().lerp(white, 0.8).multiplyScalar((a.night ? 2 : 3.4) / a.exposure), sunlight = a.sunColor.clone().multiplyScalar(a.sunlight)
    for (const cloud of [this.spray, this.breath, this.powder]) cloud.setLight(a.sunDir, sunlight, dust); this.drift.setLight(dust, sunlight)
    this.snow.u.uAlpha.value = Math.min(1, a.snowfall * 1.6); this.snow.geometry.setDrawRange(0, Math.round(this.q.flakes * clamp(0.3 + a.snowfall * 0.44, 0, 1))); this.veil.u.uAlpha.value = Math.min(1, 0.25 + a.snowfall * 0.75); this.snow.visible = this.veil.visible = a.snowfall > 0; for (const f of [this.snow, this.veil]) f.u.uCol.value.copy(flake)
    const w = c.wind;
    setLooseness(c.snow); setWind(w.cross, -w.mean, w.gust); frost.value = clamp(a.snowfall * 0.85 + (c.tempC < -12 ? 0.12 : 0), 0, 1)
  }
  private lamp() {
    const { fill, own, portrait } = this; if (!portrait) { fill.color.copy(own.color); fill.intensity = own.intensity; return }
    fill.position.copy(portrait).multiplyScalar(100).add(fill.target.position); fill.color.set('#fff1e2'); fill.intensity = Math.max(own.intensity * 0.5, this.sun.intensity * 0.24 + 0.22 / this.atm.exposure)
  }
  private axes = { x: new THREE.Vector3(), y: new THREE.Vector3() }
  /** Moves the shadow picture only by whole pixels along its own axes, so that edges stay put while the camera travels. */
  private steady(focus: THREE.Vector3, step: number, out: THREE.Vector3) {
    const z = this.atm.keyDir ?? this.atm.sunDir, { x, y } = this.axes; x.set(z.z, 0, -z.x).normalize(); y.crossVectors(z, x).normalize(); const snap = (v: number) => Math.round(v / step) * step
    const a = snap(focus.dot(x)), b = snap(focus.dot(y)), c = snap(focus.dot(z)); out.copy(x).multiplyScalar(a).addScaledVector(y, b).addScaledVector(z, c)
  }
  /** Keeps the shadow frustum on the action and the snowfall on the camera. radius in metres. */
  update(t: number, dt: number, cam: THREE.PerspectiveCamera, focus: THREE.Vector3, radius: number, heightPx: number) {
    stepWind(dt, t); crowdState.time.value = t; this.forest.update(cam.position); this.people.update(cam.position)
    const s = this.sun, c = s.shadow.camera, step = (radius * 2) / Math.max(1, s.shadow.mapSize.x) * 8
    this.steady(focus, step, s.target.position); s.position.copy(this.atm.keyDir ?? this.atm.sunDir).multiplyScalar(180).add(s.target.position); if (c.right !== radius) { c.left = c.bottom = -radius; c.right = c.top = radius; c.updateProjectionMatrix() }
    this.fill.target.position.copy(s.target.position); const back = this.atm.key ? 1 : -1; this.fill.position.set(this.atm.sunDir.x * 100 * back, back > 0 ? this.atm.sunDir.y * 100 : 60, this.atm.sunDir.z * 100 * back).add(s.target.position); this.lamp()
    const wind = windAt(cam.position.x, cam.position.z, this.blowing), low = this.low.copy(wind).multiplyScalar(0.5); this.right.setFromMatrixColumn(cam.matrixWorld, 0)
    if (this.snow.visible) { this.snow.update(dt, t, { at: cam.position, heightPx }, wind); this.veil.update(dt, t, cam.position, wind.dot(this.right)) }
    driftClouds(this.atm, { x: air.uFront.value.x, z: air.uFront.value.y }, dt); this.forest.shed(dt, this.powder); this.drift.update(dt, t, cam.position); this.spray.update(dt, t, heightPx, low); this.breath.update(dt, t, heightPx, low); this.powder.update(dt, t, heightPx, wind)
    this.marks?.render(this.r, focus, dt, this.atm.snowfall * 2.2 + air.uCreep.value.x * 3)
  }
  dispose() { for (const d of this.disposables) d.dispose(); this.hills.forEach((h) => h.dispose()); this.course?.dispose(); this.sky?.dispose(); this.sun.shadow.map?.dispose() }
}
