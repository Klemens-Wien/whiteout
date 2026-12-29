import * as THREE from 'three'
import { AthleteModel, type AthleteOptions } from '../render/athlete/AthleteModel.ts'
import * as P from '../render/athlete/pose.ts'
import { CALM, type Mood } from '../render/athlete/face.ts'
import { NO_SHIFT, type Stage } from '../render/Stage.ts'
import { venueBoard } from './boards.ts'
import { PodiumFlags } from './podiumFlags.ts'
import type { VenueScene } from '../render/world/VenueScene.ts'
import { arenaPlace, arenaShot, podiumShot, tourShot, venueShot, type ArenaView } from './showShots.ts'
import { carrying } from '../render/athlete/carry.ts'
import { exhale } from './vapour.ts'
import { feel } from '../render/world/crowdMood.ts'
import { windAt } from '../render/world/windField.ts'
import { gearShot, type GearPart } from './gearShots.ts'
import { clamp, damp, lerp, smooth } from '../sim/math.ts'

const UP = new THREE.Vector3(0, 1, 0)
const OVERVIEW = { wide: 0, tall: 0.26 }
const PLACES = [{ x: 0, height: 0.62 }, { x: -1.55, height: 0.42 }, { x: 1.55, height: 0.28 }]
/** Seconds after which bronze, silver and gold start walking to their step, and how long they need. */
const ENTER = [2.3, 1.2, 0.2], WALK = { seconds: 2.4, from: -2.6, pace: 1.02 }
export type ShowMode = 'hero' | 'figure' | 'podium' | 'hill' | 'tour' | 'arena'
/** Scenes behind menus: hero shot, athlete viewer, medal ceremony, view of the venue and flight along the loop. */
export class Showcase {
  mode: ShowMode = 'hero'
  /** Horizontal place of the subject on screen, -1 left .. 1 right. */
  side = 0.45
  /** The same on upright screens. */
  tallSide = 0
  private framing = 0
  turn = 0
  /** Where the camera stands around the athlete in front of the hill. */
  view: ArenaView = 'back'
  /** Piece of equipment in close-up, or null for the whole athlete. */
  part: GearPart | null = null
  private close = false; private zoom = 0; private flags: PodiumFlags | null = null
  private wind = new THREE.Vector3(); private lamp = new THREE.Vector3()
  private stage: Stage; private group = new THREE.Group(); private people: { m: AthleteModel; pose: (t: number) => P.Pose; at: THREE.Vector3; yaw: number; enter?: number; mood?: Mood }[] = []; private t = 0; private cut = true; private spin = 0; private key = ''; private props: THREE.Object3D[] = []; private base = new THREE.Vector3(); private hd = 0; private holder: THREE.Scene | null = null
  constructor(stage: Stage) { this.stage = stage }
  private attach() {
    const v = this.stage.venue; if (!v || this.holder === v.scene) return; this.holder = v.scene; v.scene.add(this.group); v.announce(venueBoard(v.geo.venue)); this.cut = true
    if (v.hills[0]) { const here = arenaPlace(v); this.base.copy(here.at); this.hd = here.heading } else if (v.geo.courses[0]) { const p = v.geo.courses[0].pos(-16, 0); this.base.set(p.x, p.h + 0.02, p.z); this.hd = p.heading } else { this.base.set(6, v.geo.height(6, 2) + 0.4, 2); this.hd = 0 }
  }
  private clear() { for (const p of this.people) { p.m.removeFromParent(); p.m.dispose() } this.people = []; for (const o of this.props) { o.removeFromParent(); o.traverse((q) => { const m = q as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); for (const t of ([] as THREE.Material[]).concat(m.material)) { (t as THREE.MeshStandardMaterial).map?.dispose(); t.dispose() } } }) } this.props = [] }
  private add(o: AthleteOptions, pose: (t: number) => P.Pose, x: number, z: number, yaw: number, y = 0) { const m = new AthleteModel(o); m.rotation.order = 'YXZ'; this.group.add(m); this.people.push({ m, pose, at: new THREE.Vector3(x, y, z), yaw }) }
  hero(xc: AthleteOptions, jump: AthleteOptions, key: string) {
    if (this.mode === 'hero' && this.key === key) return; this.clear(); this.mode = 'hero'; this.key = key; this.cut = true; this.t = 0
    this.add({ ...xc, outfit: 'xc', bare: true }, (t) => P.rest(t), 0, 0, 0.3); this.add({ ...jump, outfit: 'jump' }, (t) => P.stand(t + 2), -1.15, -0.75, 0.05)
  }
  /** Athlete viewer. `close` shows the bare head for choosing the looks. */
  figure(o: AthleteOptions, key: string, close = false) { this.close = close; if (this.mode === 'figure' && this.key === key) return; const same = this.mode === 'figure'; this.clear(); this.mode = 'figure'; this.key = key; this.cut = !same; this.add(o, (t) => P.stand(t), 0, 0, 0.12); if (close) this.hideSkis() }
  /** One athlete on foot in the out-run, the skis at hand, with the whole hill in the picture. */
  arena(o: AthleteOptions, key: string, view: ArenaView, stance: 'carrying' | 'skiing' = 'carrying') {
    const id = `${view}${stance}${key}`; if (this.mode === 'arena' && this.key === id) return
    const how = view === 'back' ? 'shoulder' : 'upright', same = this.mode === 'arena' && this.view === view; this.clear(); this.mode = 'arena'; this.key = id; this.view = view; if (!same) { this.cut = true; this.t = 0; this.part = null }
    if (stance === 'skiing') this.add(o, (t) => P.stand(t), 0, 0, 0.12); else this.add({ ...o, carry: how }, (t) => carrying(how, t), 0, 0, view === 'back' ? Math.PI : 0.12)
  }
  podium(list: AthleteOptions[], nations: string[]) {
    this.clear(); this.mode = 'podium'; this.key = 'podium'; this.cut = true; this.t = 0; const H = PLACES.map((p) => p.height), X = PLACES.map((p) => p.x)
    const g = new THREE.Group(); const cv = document.createElement('canvas'); cv.width = 768; cv.height = 128; const c = cv.getContext('2d')!; c.fillStyle = '#1b1f24'; c.fillRect(0, 0, 768, 128); c.fillStyle = '#f3f5f7'; c.font = '800 92px "Archivo Variable", Archivo, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; ['1', '2', '3'].forEach((n, i) => c.fillText(n, 128 + i * 256, 70)); const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace
    H.forEach((h, i) => { const top = new THREE.MeshStandardMaterial({ color: '#e9edf0', roughness: 0.7 }), front = new THREE.MeshStandardMaterial({ map: tex.clone(), roughness: 0.6 }); front.map!.repeat.set(1 / 3, 1); front.map!.offset.x = i / 3; front.map!.needsUpdate = true; const b = new THREE.Mesh(new THREE.BoxGeometry(1.5, h, 1.2), [top, top, top, top, front, top]); b.position.set(X[i]!, h / 2, 0); b.castShadow = b.receiveShadow = true; g.add(b) })
    this.flags = new PodiumFlags(nations); this.group.add(g, this.flags); this.props.push(g, this.flags)
    list.slice(0, 3).forEach((o, i) => this.add({ ...o, outfit: 'podium', bib: undefined }, (t) => this.ceremony(i, t), X[i]!, 0.05, 0, H[i]!)); this.people.forEach((p, i) => { p.enter = ENTER[i]!; p.mood = { joy: [1, 0.75, 0.7][i]!, effort: 0, breath: 0.1 } }); this.hideSkis()
  }
  /** Gold cheers, silver waves, bronze applauds; in between everybody stands at ease. */
  private ceremony(place: number, t: number): P.Pose {
    const calm = P.stand(t + place * 1.7), since = t - ENTER[place]! - WALK.seconds, own = [P.CHEER(t * 0.8), P.WAVE(t), P.APPLAUD(t)][place]!, again = 0.5 + 0.5 * Math.sin(t * 0.62 - place * 1.3)
    return P.mix(calm, own, smooth(clamp((since - 0.5) / 0.7, 0, 1)) * (since < 3 ? 1 : smooth(clamp(again * 2.4 - 0.7, 0, 1))))
  }
  /** Comes from behind and steps up. Returns the walking pose while on the way. */
  private walkIn(p: (typeof this.people)[number], t: number): P.Pose | null {
    if (p.enter === undefined) return null
    const q = (t - p.enter) / WALK.seconds; if (q >= 1.12) return null
    const k = clamp(q, 0, 1), z = lerp(WALK.from, p.at.z, k), up = smooth(clamp((z + 1.15) / 0.75, 0, 1)); p.m.position.set(p.at.x, p.at.y * up, z)
    return P.mix(P.walk(((z - WALK.from) / WALK.pace)), p.pose(t), smooth(clamp((q - 0.92) / 0.2, 0, 1)))
  }
  private hideSkis() { for (const p of this.people) for (const o of [p.m.rig.skiL, p.m.rig.skiR, p.m.rig.poleL, p.m.rig.poleR]) o.visible = false }
  /** Flight along the race loop. */
  tour() { if (this.mode === 'tour') return; this.clear(); this.mode = 'tour'; this.key = 'tour'; this.cut = true; this.t = 0 }
  hillShot() { if (this.mode === 'hill') return; this.clear(); this.mode = 'hill'; this.key = 'hill'; this.cut = true; this.t = 0 }
  update(dt: number) {
    this.attach(); const v = this.stage.venue; if (!v) return; this.t += dt; const st = this.stage, t = this.t, port = st.camera.aspect < 0.9, B = this.base
    this.group.position.copy(B); const face = this.hd + (this.mode === 'hero' ? Math.PI : 0); this.group.rotation.y = face
    this.spin = damp(this.spin, this.turn, 8, dt); this.zoom = damp(this.zoom, this.close ? 1 : 0, 5, dt)
    for (const p of this.people) { p.m.position.copy(p.at); p.m.rotation.set(0, p.yaw + (this.mode === 'figure' || (this.mode === 'arena' && this.view === 'front') ? this.spin : 0), 0); p.m.setLevel(0); const walking = this.walkIn(p, t); p.m.feel(p.mood ?? CALM, st.camera.position); p.m.update(walking ?? p.pose(t), Math.max(dt, 1e-3), walking ? 22 : 7); if (dt > 0) exhale(v, p.m, { cycle: t / 3.8 + p.at.x, heading: face + p.m.rotation.y, speed: 0 }, dt) }
    feel(this.mode === 'podium' ? { excite: 0.72, rhythm: 0.25, hot: 0.3, radius: 25, pace: 1 } : { excite: 0.25, pace: 1 }, this.stage.focus, dt)
    const pos = new THREE.Vector3(), look = new THREE.Vector3(); let fov = 34, rate = 2.4, blur = 0
    const rel = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), face).add(B)
    if (this.mode === 'arena') { this.arenaFrame(v, dt); return }
    if (this.mode === 'podium') this.flags?.update(t, dt, windAt(B.x, B.z, this.wind).length())
    v.portrait = this.mode === 'podium' || this.mode === 'figure' ? this.lamp.set(-0.62, 0.42, 0.78).applyAxisAngle(UP, face).normalize() : null
    if (this.mode === 'hill' || this.mode === 'tour') {
      const shot = this.mode === 'tour' ? tourShot(v, t) : venueShot(v, t); pos.copy(shot.pos); look.copy(shot.look); fov = shot.fov
      if (!port) { const d = pos.distanceTo(look), across = new THREE.Vector3().subVectors(look, pos).cross(new THREE.Vector3(0, 1, 0)).normalize(); look.addScaledVector(across, -this.side * 0.8 * Math.tan((fov * Math.PI) / 360) * d * Math.min(2, st.camera.aspect)) }
    }
    else {
      const podium = this.mode === 'podium' ? podiumShot(t, PLACES) : null, fig = this.mode === 'figure'
      if (podium && podium.x * 100 + podium.fov !== this.framing) { this.framing = podium.x * 100 + podium.fov; this.cut = true }
      const sw = Math.sin(t * 0.11), R = podium ? podium.distance * (port ? 1.38 : podium.x ? 1 : clamp(1.95 / st.camera.aspect, 1, 1.3)) : fig ? lerp(4.9, port ? 2.35 : 1.75, this.zoom) : lerp(4.7, 4.3, smooth(t / 9)), a = podium ? podium.turn : fig ? 0 : 0.22 + sw * 0.12
      const eye = podium ? podium.eye : fig ? lerp(1.25, 1.62, this.zoom) : 0.86, aim = podium ? podium.aim : fig ? lerp(0.98, 1.56, this.zoom) : 1.12; const x = podium ? podium.x : 0; pos.copy(rel(x + Math.sin(a) * R, eye, Math.cos(a) * R)); look.copy(rel(podium ? x : fig ? 0 : -0.35, aim, 0)); fov = podium ? podium.fov : 31; blur = podium && podium.x ? 2.6 : 1.7
      // place the subject beside the panels: shift the aim along the camera's right and up axes
      const d = pos.distanceTo(look), half = Math.tan((fov * Math.PI) / 360) * d, right = new THREE.Vector3().subVectors(look, pos).cross(new THREE.Vector3(0, 1, 0)).normalize()
      if (port) { look.y -= half * (podium ? podium.fov > 30 ? 0.86 : 0.7 : 0.62) } else { const s = -this.side * half * Math.min(2, st.camera.aspect); look.addScaledVector(right, s); pos.addScaledVector(right, s * 0.35) }
    }
    st.focus.copy(B); if (this.mode === 'hill' && v.hills[0]) st.focus.set(0, -20, 60); if (this.mode === 'tour') st.focus.copy(look); st.shadowRadius = this.mode === 'hill' ? 130 : this.mode === 'tour' ? 45 : 11
    st.shift = this.mode === 'hill' || this.mode === 'tour' ? OVERVIEW : NO_SHIFT; st.aim({ pos, look, fov, blur }, this.cut ? 0 : rate, dt); this.cut = false
  }
  private arenaFrame(v: VenueScene, dt: number) {
    const st = this.stage, here = arenaPlace(v), man = this.people[0], { aspect } = st.camera, { side, tallSide, part } = this
    this.group.position.copy(here.at); this.group.rotation.y = here.heading; if (man) man.m.rotation.x = here.slope * Math.cos(man.m.rotation.y)
    v.portrait = this.lamp.set(this.view === 'back' ? 0.7 : -0.62, 0.42, this.view === 'back' ? 0.6 : 0.78).applyAxisAngle(UP, here.heading).normalize()
    this.group.updateMatrixWorld(true); const shot = part && man ? gearShot(man.m, part, { aspect, side, tallSide, heading: here.heading }) : arenaShot(v, { time: this.t, view: this.view, aspect, side, tallSide })
    st.focus.copy(here.at); st.shadowRadius = part ? 6 : 14; st.shift = NO_SHIFT; st.aim(shot, this.cut ? 0 : 3.4, dt); this.cut = false
  }
  recut() { this.cut = true }
  hide() { const v = this.stage.venue; if (v) v.portrait = null; this.clear(); this.key = ''; this.group.removeFromParent(); this.holder = null }
}
