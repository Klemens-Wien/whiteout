import * as THREE from 'three'
import { nationByCode } from '../data/nations.ts'
import { config, consumeLatches, effort, paceState, readControls, setGameKeys } from '../input/input.ts'
import { LEVELS, raceOptions } from '../input/levels.ts'
import { RaceIntent, isTuckable, safeSpeed, type RaceIntentOptions } from '../input/raceIntent.ts'
import { AthleteModel, type AthleteOptions } from '../render/athlete/AthleteModel.ts'
import { exhale } from './vapour.ts'
import { mannerOf, moodOf, personal, recover, type Manner } from '../render/athlete/manner.ts'
import * as P from '../render/athlete/pose.ts'
import { Trail, skiing } from './tracks.ts'
import { followClock, windAt, windForce } from '../render/world/windField.ts'
import { NO_SHIFT, type Stage } from '../render/Stage.ts'
import { BeatRing } from '../render/world/beatRing.ts'
import { feel, type Feeling } from '../render/world/crowdMood.ts'
import type { Course } from '../sim/course.ts'
import { clamp, clamp01, damp, lerp, smooth, smoothstep, wrapAngle } from '../sim/math.ts'
import { RACE_DT, gradeAt, idleInput, liveGap, stepRace, type Race, type RaceInput, type Racer } from '../sim/race.ts'
import { markTape, quantRace, raceTape, splitTape } from '../sim/replay.ts'
import { naturalLength, paceOf, type PushScheme } from '../sim/stroke.ts'
import type { BibRole } from '../sim/competition.ts'
import { bibStyle } from './bibs.ts'
import { raceBoard } from './boards.ts'
import { emit } from './events.ts'
import { orbit } from './orbit.ts'
import { raceShot, type RaceCam } from './raceShots.ts'
import { TrackCameras } from './trackCameras.ts'
import { queueUp } from './startQueue.ts'

export type { RaceCam }
export interface RaceSetup { race: Race; playerId: string | null; camera: RaceCam; bibs: Record<string, number | string>; bibRoles?: Record<string, BibRole>; team?: boolean; pursuit: boolean; laps: number; ghost?: { race: Race; tape: string; look: AthleteOptions }; live?: LiveField; intent?: RaceIntentOptions; beatRing?: boolean; /** Training: only this part of the loop is skied, in metres. */ part?: { from: number; to: number } }
/** Opponents skiing on other devices. `peek` returns the newest known state of each of them. */
export interface LiveField { riders: { id: string; name: string; look: AthleteOptions }[]; peek: (id: string) => LiveSample | null; hold: () => boolean; send: (s: LiveSample) => void }
export interface LiveSample { dist: number; d: number; v: number; phase: number; tech: number; time: number; age: number }
export const TECHS = ['start', 'v1', 'v2', 'double', 'tuck', 'glide', 'brake', 'fall', 'finish'] as const
const SHIFT = { wide: 0.12, tall: 0.08 }
/** The first moments behind the line run in slow motion. */
const FINISH_SLOW = { seconds: 2.2, speed: 0.4 }
/** Training goes on quickly: seconds between the end of the part and the evaluation. */
const PART_END = 1.1
interface Shadow { m: AthleteModel; id: string; name: string; dist: number; d: number; v: number; phase: number; side: number; tech: string; time: number }
export type RaceStageName = 'intro' | 'count' | 'run' | 'finish' | 'over'
export interface RaceHud { stage: RaceStageName; count: number; t: number; me: Racer | null; rank: number; field: number; speed: number; dist: number; total: number; section: string; grade: number; reserve: number; fatigue: number; exhausted: boolean; gapA: number; gapB: number; nameA: string; nameB: string; natA: string; natB: string; beat: number; beatOn: boolean; tap: string; tapAt: number; combo: number; tuckable: boolean; off: boolean; draft: number; lap: number; laps: number; startIn: number; split: { label: string; gap: number; rank: number; at: number } | null; leg: number; skid: number; ghost: number; scheme: PushScheme; effort: number; level: number; edge: boolean; bend: number }

interface Actor { r: Racer; m: AthleteModel; manner: Manner; trail: Trail; wait: { s: number; d: number }; x: number; y: number; z: number; px: number; py: number; pz: number; hd: number; lean: number; seen: number; rank: number; ath: string; acc: number }

export class RacePlay {
  hud: RaceHud = { stage: 'intro', count: 3, t: 0, me: null, rank: 1, field: 1, speed: 0, dist: 0, total: 1, section: '', grade: 0, reserve: 1, fatigue: 0, exhausted: false, gapA: NaN, gapB: NaN, nameA: '', nameB: '', natA: '', natB: '', beat: 0, beatOn: false, tap: 'none', tapAt: -9, combo: 0, tuckable: false, off: false, draft: 0, lap: 1, laps: 1, startIn: 0, split: null, leg: 0, skid: 0, ghost: NaN, scheme: 'beat', effort: 0, level: 1, edge: false, bend: 0 }
  tape = raceTape()
  onStage: ((s: RaceStageName) => void) | null = null
  paused = false
  /** Counters for the statistics. */
  count = { perfect: 0, pushes: 0, overtakes: 0, top: 0 }
  private ghost: { race: Race; read: () => RaceInput; m: AthleteModel } | null = null; private shadows: Shadow[] = []; private sent = 0
  readonly setup: RaceSetup; readonly race: Race; readonly course: Course
  private stage: Stage; readonly actors: Actor[] = []; private acc = 0; private t = 0; private cut = true; private focusId: string; private lastRank = 0; private splits = 0; private camHd = 0; input: RaceInput = idleInput(); private tmp = new THREE.Vector3(); private gust = new THREE.Vector3(); private lastBeat = 0; private intent: RaceIntent; private look = 0; private boardAt = -1; private ring: BeatRing | null = null
  constructor(stage: Stage, setup: RaceSetup) {
    this.stage = stage; this.setup = setup; this.race = setup.race; this.course = setup.race.spec.course; this.tv = new TrackCameras(this.course, (x, z) => stage.venue!.geo.height(x, z)); this.focusId = setup.playerId ?? setup.race.racers[0]!.id; effort.reset(); setGameKeys(true)
    this.intent = new RaceIntent(setup.intent ?? raceOptions(LEVELS.standard)); this.hud.scheme = this.target.spec.scheme ?? 'beat'
    const scene = stage.venue!.scene
    for (const r of this.race.racers) { const m = this.model(r); scene.add(m); this.actors.push({ r, m, manner: mannerOf(r.athlete.id), trail: new Trail(), wait: { s: 0, d: 0 }, x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, hd: 0, lean: 0, seen: 0, rank: 0, ath: r.athlete.id, acc: 0 }) }
    if (setup.playerId && this.hud.scheme !== 'beat' && setup.beatRing !== false) { this.ring = new BeatRing(); scene.add(this.ring) }
    if (setup.ghost) { const m = new AthleteModel(setup.ghost.look); m.rotation.order = 'YXZ'; m.traverse((o) => { const q = o as THREE.Mesh; if (q.isMesh) { q.castShadow = false; const f = (x: THREE.Material) => { x.transparent = true; x.opacity = 0.34; x.depthWrite = true }; Array.isArray(q.material) ? q.material.forEach(f) : f(q.material) } }); scene.add(m); this.ghost = { race: setup.ghost.race, read: raceTape().load(splitTape(setup.ghost.tape).data).reader(), m } }
    if (setup.live) setup.live.riders.forEach((q, i) => { const m = new AthleteModel(q.look); m.rotation.order = 'YXZ'; scene.add(m); this.shadows.push({ m, id: q.id, name: q.name, dist: 0, d: (i % 2 ? 1 : -1) * (1.3 + 1.3 * (i >> 1)), v: 0, phase: 0, side: 1, tech: 'start', time: 0 }) })
    queueUp(this.actors, this.course.spec.width / 2, 0); for (const a of this.actors) this.place(a, true)
    this.camHd = this.course.pos(this.target.dist, 0).heading; this.updateActors(0.016, 1, true)
  }
  private model(r: Racer) {
    const a = r.athlete, n = nationByCode(a.nation), id = r.id
    const m = new AthleteModel({ gender: a.gender, outfit: 'xc', kit: n.kit, look: a.look, bib: this.setup.bibs[id] ?? r.index + 1, bibStyle: bibStyle(a.nation, this.setup.bibRoles?.[id], this.setup.team) }); m.rotation.order = 'YXZ'; return m
  }
  private tv: TrackCameras
  private go(s: RaceStageName) { if (this.hud.stage !== s) { this.hud.stage = s; this.t = 0; this.cut = true; this.onStage?.(s) } }
  get me(): Racer | null { return this.setup.playerId ? this.race.racers.find((r) => r.id === this.setup.playerId) ?? null : null }
  get target(): Racer { return this.race.racers.find((r) => r.id === this.focusId) ?? this.race.order[0]! }
  /** Spectators can switch between athletes. */
  follow(step: number) { const o = this.race.order, i = o.findIndex((r) => r.id === this.focusId); this.focusId = o[(i + step + o.length) % o.length]!.id; this.cut = true }
  skipIntro() { if (this.hud.stage === 'intro') this.go('count') }
  update(dt: number) {
    if (this.paused) dt = 0
    const c = readControls(dt), h = this.hud, race = this.race, me = this.me, tgt = this.target; this.t += dt; if (h.stage === 'finish' && this.t < FINISH_SLOW.seconds && !this.setup.part) dt *= FINISH_SLOW.speed
    if (h.stage === 'intro' && (this.setup.live ? !this.setup.live.hold() : this.t > 4.2 || (c.a && this.t > 0.5))) { this.go('count') }
    if (h.stage === 'count') { const left = 3 - this.t; if (Math.ceil(left) !== h.count && left > 0) { h.count = Math.ceil(left); emit('beat', 0) } if (left <= 0) { h.count = 0; emit('gun'); this.go('run'); this.cut = false } }
    if (h.stage === 'run' || h.stage === 'finish') {
      h.tuckable = isTuckable(race, tgt); this.look = damp(this.look, c.look, 7, dt)
      if (me) this.input = quantRace(this.intent.read(c, race, me, dt))
      // a late start in a pursuit is not a wait: the clock runs fast until shortly before the own start
      const early = me && !me.started && me.spec.startAt - race.t > 5 && this.t > 1.2; if (early && dt > 0) { for (let i = 0; i < 70 && me.spec.startAt - race.t > 5; i++) stepRace(race, {}, RACE_DT); queueUp(this.actors, this.course.spec.width / 2, 0); for (const a of this.actors) this.place(a, true) }
      this.acc += dt; let n = 0
      while (this.acc >= RACE_DT && n < 12) {
        this.acc -= RACE_DT; n++; for (const a of this.actors) { a.px = a.x; a.py = a.y; a.pz = a.z }
        if (me && !me.finished) this.tape.push(this.input)
        const wasTap = me?.tapAt ?? 0, fallen = me ? me.fallT > 0 : false; stepRace(race, me ? { [me.id]: me.finished ? idleInput() : this.input } : {}, RACE_DT); if (this.ghost) { const G = this.ghost.race.racers[0]!; stepRace(this.ghost.race, { me: G.finished ? idleInput() : this.ghost.read() }, RACE_DT) }
        queueUp(this.actors, this.course.spec.width / 2, RACE_DT); for (const a of this.actors) this.place(a, false)
        if (me) { if (me.tapAt !== wasTap) { emit(me.lastTap === 'perfect' ? 'perfect' : me.lastTap === 'hasty' ? 'hasty' : 'pole', me.combo); this.count.pushes++; if (me.lastTap === 'perfect') this.count.perfect++ } if (!fallen && me.fallT > 0) { emit('fall'); this.stage.shake = 2 } }
      }
      if (n === 12) this.acc = 0
      if (n > 0) consumeLatches()
      if (me?.exhausted && config.ownEffort && paceState.level > 1) { effort.reset(); emit('spent') }
      if (me?.finished && h.stage === 'run') { emit('finish', me.rank); this.go('finish') }
      if (!me && race.done && h.stage === 'run') this.go('finish')
      if (h.stage === 'finish' && this.t > (this.setup.part ? PART_END : me ? 7 : 4)) this.go('over')
    }
    followClock(this.race.t); this.updateActors(Math.max(dt, 1e-4), clamp(this.acc / RACE_DT, 0, 1), dt > 0); this.fillHud(dt); this.camera(dt); this.beatRing(dt)
    const a = this.actors.find((x) => x.r === tgt); if (a) feel(this.stands(tgt), a, dt)
  }
  /** Whoever stands by the track gets loud when the race comes past; the last stretch and a good place lift the whole stadium. */
  private stands(r: Racer): Feeling {
    const { stage } = this.hud, left = this.race.spec.distance - r.dist, duel = this.race.racers.some((o) => o !== r && !o.finished && Math.abs(o.dist - r.dist) < 6)
    if (stage === 'finish' || r.finished) return { excite: r.rank <= 3 ? 1 : r.rank <= 10 ? 0.7 : 0.5, hot: 0.3, radius: 35 }
    if (stage !== 'run') return { excite: 0.28, tense: 0.4, rhythm: 0.7 }
    return left < 250 ? { excite: 0.75, tense: duel ? 0.35 : 0, hot: 0.5, radius: 45 } : { excite: 0.3, hot: 0.6, radius: 26 }
  }
  private place(a: Actor, both: boolean) { const p = this.course.pos(a.r.dist + a.wait.s, a.r.d + a.wait.d); a.x = p.x; a.y = p.h + 0.035; a.z = p.z; a.hd = p.heading; if (both) { a.px = a.x; a.py = a.y; a.pz = a.z } }
  private updateActors(dt: number, f: number, live: boolean) {
    const cam = this.stage.camera.position, { lod: [d0, d1], close } = this.stage.quality, order = this.actors.map((a) => a.rank).sort((p, q) => p - q), full = Math.min(d0, order[Math.min(close, order.length) - 1]!), T = this.stage.t, zoom = Math.tan((this.stage.camera.fov * Math.PI) / 360) / Math.tan((56 * Math.PI) / 360), { spray, marks, conditions } = this.stage.venue!, going = skiing(conditions.snow), fwd = this.tmp
    this.stage.camera.getWorldDirection(fwd)
    for (const a of this.actors) {
      const r = a.r, x = lerp(a.px, a.x, f), y = lerp(a.py, a.y, f), z = lerp(a.pz, a.z, f), dx = x - cam.x, dy = y - cam.y, dz = z - cam.z, dist = Math.hypot(dx, dy, dz), behind = dx * fwd.x + dy * fwd.y + dz * fwd.z < -4
      if (r.athlete.id !== a.ath) { a.ath = r.athlete.id; a.manner = mannerOf(a.ath); const old = a.m; a.m = this.model(r); old.parent?.add(a.m); old.removeFromParent(); old.dispose() }
      const gone = r.finished && r.v < 0.6 && T - a.seen > 9 && r.id !== this.focusId; if (!r.finished) a.seen = T
      a.m.visible = !behind && dist < 420 && !gone && (dist > 2.4 || r.id === this.focusId); a.rank = a.m.visible ? dist * zoom * (a.m.level === 0 ? 0.85 : 1) : 1e6; if (!a.m.visible) continue
      a.m.setLevel(a.rank <= full || r.id === this.focusId ? 0 : dist * zoom < d1 ? 1 : 2)
      // far skiers move in coarser steps
      a.acc += dt; if (dist > 70 && a.acc < 0.05) { a.m.position.set(x, y, z); continue } const adt = a.acc; a.acc = 0
      const g = gradeAt(this.race, r.dist), kap = this.course.at(this.course.curv, r.dist), yaw = Math.atan2(-r.vd, Math.max(2, r.v)) * 0.8
      a.lean = damp(a.lean, clamp(r.v * r.v * kap / 9.81, -0.6, 0.6) * 0.62, 6, adt)
      a.m.position.set(x, y, z); a.m.rotation.set(-Math.atan(g), a.hd + yaw, -a.lean * 0.9)
      const cyc = (r.side > 0 ? 0 : 0.5) + r.phase * 0.5, pw = clamp01((r.power / Math.max(1, r.body.cp) - 0.5) / 1.1); let pose: P.Pose, rate = 26
      if (!r.started || (r.dist < 0.6 && r.v < 0.6 && !r.finished)) { pose = P.START; rate = 8 }
      else if (r.tech === 'fall') { pose = r.fallT > 0.9 ? P.tumble(T + r.index) : P.mix(P.tumble(T), P.START, 0.7); rate = 12 }
      else if (r.tech === 'finish') { pose = r.v > 2.2 ? P.glide(T + r.index) : r.rank <= 3 && r.techT < 6 ? P.CHEER(T + r.index) : recover(a.manner, this.tired(r), r.techT - 3, T); rate = r.v > 2.2 ? 5 : 3.2 }
      else if (r.tech === 'tuck') { pose = P.tuck(T + r.index, r.skid * 0.02); rate = 9 }
      else if (r.tech === 'brake') { pose = P.PLOW; rate = 9 }
      else if (r.tech === 'glide') { pose = Math.abs(kap) > 0.02 ? P.cornerStep(T * 1.4, Math.sign(kap)) : P.glide(T + r.index); rate = 10 }
      else if (Math.abs(kap) > 0.03 && g < 0.03 && r.v > 6) { pose = P.cornerStep(cyc * 1.5, Math.sign(kap)); rate = 14 }
      else if (r.tech === 'double') pose = P.doublePole(cyc, pw, r.v)
      else if (r.tech === 'v1' || r.tech === 'start') pose = P.skateV1(cyc, pw, Math.max(g, r.tech === 'start' ? 0.05 : 0))
      else pose = P.skateV2(cyc, pw, r.v)
      if (r.tech !== 'fall') pose = this.alive(a, pose, { pw, kap })
      a.m.update(pose, adt, rate)
      if (live && marks && dist < 60) a.trail.leave(marks, a.m, going)
      if (live && dist < 22) exhale(this.stage.venue!, a.m, { cycle: T * (0.55 + 0.35 * pw) + r.index * 0.37, heading: a.hd, speed: r.v }, adt)
      if (live && dist < 45) { const push = r.tech === 'v1' || r.tech === 'v2' || r.tech === 'start'; if (r.skid > 0.12 || r.tech === 'brake') spray.emit(x, y, z, 0, 0.8, 0, 2.4, 2, 0.4); else if (!push && r.v > 7 && Math.random() < 0.45) spray.emit(x - Math.sin(a.hd) * 0.8, y, z - Math.cos(a.hd) * 0.8, Math.sin(a.hd) * r.v * 0.45, 0.45, Math.cos(a.hd) * r.v * 0.45, 0.9, 1, 0.16); else if (push && r.phase < 0.16 && Math.random() < 0.5) spray.emit(x - Math.cos(a.hd) * -r.side * 0.4, y, z + Math.sin(a.hd) * -r.side * 0.4, 0, 0.4, 0, 1.1, 1, 0.22); else if (r.tech === 'fall' && r.v > 2) spray.emit(x, y, z, 0, 1.4, 0, 3.4, 4, 0.5) }
    }
    if (this.ghost) this.moveShadow(this.ghost.m, this.ghost.race.racers[0]!, dt, 1.6)
    if (this.setup.live) this.moveLive(dt)
    const t = this.actors.find((a) => a.r.id === this.focusId)!; this.stage.focus.set(lerp(t.px, t.x, f), lerp(t.py, t.y, f) + 0.6, lerp(t.pz, t.z, f)); this.stage.shadowRadius = 21
  }
  /** 0 fresh .. 1 empty. The reserve shows early, the fatigue of the whole race stays. */
  private tired(r: Racer) { return r.exhausted ? 1 : clamp01(0.62 * (1 - r.body.reserve / r.body.reserveMax) ** 1.6 + 0.55 * r.body.fatigue) }
  /** Own style, tiredness, wind, expression and the look at rivals or into the bend. */
  private alive(a: Actor, pose: P.Pose, { pw, kap }: { pw: number; kap: number }): P.Pose {
    const r = a.r, T = this.stage.t, tired = this.tired(r), run = r.tech !== 'finish' && r.started, w = windAt(a.x, a.z, this.gust), side = w.x * Math.cos(a.hd) - w.z * Math.sin(a.hd), low = r.tech === 'finish' && r.v < 2.2
    const p = low ? P.mix(pose, pose, 0) : personal(pose, a.manner, { t: T, tired, work: run ? pw : 0, wind: Math.sign(side) * windForce(Math.abs(side)) })
    const joy = r.tech === 'finish' && r.rank <= 3 ? 1 : 0; a.m.feel(moodOf({ tired, work: run ? pw : 0, joy }), this.watch(a, run))
    if (run && r.tech !== 'tuck') { const rival = a.m.level === 0 ? this.beside(a) : null; p.hw += Math.max(-0.5, Math.min(0.5, kap * 7)); if (rival) p.hw += Math.sign(rival.r.d - r.d) * 0.55 * smoothstep(0.55, 0.9, Math.sin(T * 0.55 + a.manner.at)) }
    return p
  }
  /** Eyes rest on the track ahead, behind the line on the camera. */
  private watch(a: Actor, run: boolean): THREE.Vector3 | null {
    if (a.m.level !== 0) return null
    if (!run) return a.r.tech === 'finish' && a.r.techT > 1.5 ? this.stage.camera.position : null
    const p = this.course.pos(a.r.dist + 9, a.r.d * 0.7); return new THREE.Vector3(p.x, p.h + 0.3, p.z)
  }
  private beside(a: Actor): Actor | null { for (const b of this.actors) if (b !== a && b.r.started && !b.r.finished && Math.abs(b.r.dist - a.r.dist) < 3.5 && Math.abs(b.r.d - a.r.d) < 4.5) return b; return null }
  /** Remote skiers: carried on with their last speed and pulled softly towards each new report. */
  private moveLive(dt: number) {
    const L = this.setup.live!, me = this.me; for (const s of this.shadows) {
      const q = L.peek(s.id); if (q) { const want = q.dist + q.v * Math.min(1.5, q.age); s.v = damp(s.v, q.v, 5, dt); s.dist += s.v * dt; s.dist = Math.abs(want - s.dist) > 25 ? want : damp(s.dist, want, 2.5, dt); s.d = damp(s.d, q.d, 4, dt); s.tech = TECHS[q.tech] ?? 'glide'; s.time = q.time; const ph = s.phase + dt * 0.95; if (ph >= 1) s.side = -s.side; s.phase = ph % 1 }
      this.moveShadow(s.m, s, dt, 0)
    }
    this.sent += dt; if (me && this.sent > 0.16 && dt > 0 && this.hud.stage !== 'intro') { this.sent = 0; L.send({ dist: me.dist, d: me.d, v: me.v, phase: me.phase, tech: TECHS.indexOf(me.tech as 'v1'), time: me.finished ? me.time : 0, age: 0 }) }
  }
  private moveShadow(m: AthleteModel, g: { dist: number; d: number; v: number; phase: number; side: number; tech: string }, dt: number, min: number) {
    const p = this.course.pos(g.dist, g.d), me = this.target, gr = gradeAt(this.race, g.dist), c = (g.side > 0 ? 0 : 0.5) + g.phase * 0.5
    m.visible = Math.abs(g.dist - me.dist) >= min && Math.abs(g.dist - me.dist) < 160 && (this.race.t > 0 || !min); m.position.set(p.x, p.h + 0.035, p.z); m.rotation.set(-Math.atan(gr), p.heading, 0); m.setLevel(Math.abs(g.dist - me.dist) > 40 ? 1 : 0)
    m.update(this.race.t <= 0 ? P.START : g.tech === 'tuck' ? P.tuck(this.stage.t) : g.tech === 'glide' || g.tech === 'finish' ? P.glide(this.stage.t) : g.tech === 'brake' ? P.PLOW : g.tech === 'v1' || g.tech === 'start' ? P.skateV1(c, 0.6, Math.max(0.04, gr)) : g.tech === 'double' ? P.doublePole(c, 0.6, g.v) : P.skateV2(c, 0.6, g.v), dt, 22)
  }
  private fillHud(dt: number) {
    const h = this.hud, r = this.target, o = this.race.order, i = o.indexOf(r); h.t = this.race.t; h.me = r; h.rank = r.rank; h.field = o.length; h.speed = r.v * 3.6; h.dist = clamp(r.dist, 0, this.race.spec.distance); h.total = this.race.spec.distance
    h.section = this.course.sectionAt(Math.max(0, r.dist)); h.grade = gradeAt(this.race, r.dist); h.reserve = r.body.reserve / r.body.reserveMax; h.fatigue = r.body.fatigue; h.exhausted = r.exhausted; h.draft = r.draft; h.off = r.off; h.skid = r.skid
    const A = o[i - 1], B = o[i + 1]; const sm = (v: number, n: number) => (Number.isFinite(v) && Math.abs(v - n) < 6 ? damp(v, n, 3, dt) : n)
    h.gapA = A && !A.finished && r.started ? sm(h.gapA, Math.max(0, liveGap(r, A))) : NaN; h.nameA = A ? A.athlete.last : ''; h.natA = A ? A.athlete.nation : ''; h.gapB = B && r.started ? sm(h.gapB, Math.max(0, B.started ? liveGap(B, r) : B.spec.startAt - this.race.t + r.dist / Math.max(3, r.v))) : NaN; h.nameB = B ? B.athlete.last : ''; h.natB = B ? B.athlete.nation : ''
    const pushing = r.tech === 'v1' || r.tech === 'v2' || r.tech === 'double' || r.tech === 'start'; h.beatOn = pushing; h.beat = r.phase; h.effort = r.stroke && h.scheme !== 'poles' ? paceOf(r.stroke, naturalLength(h.grade)) : r.input.pace; h.tap = r.lastTap; h.tapAt = r.tapAt; h.combo = r.combo; h.lap = Math.min(this.setup.laps, Math.floor(Math.max(0, r.dist) / this.course.length) + 1); h.laps = this.setup.laps; h.leg = r.leg; h.level = paceState.level; h.edge = !!r.input.edge; h.bend = this.bendAhead(r); h.ghost = this.ghost ? this.ghost.race.racers[0]!.dist : NaN; h.startIn = r.started ? 0 : r.spec.startAt - this.race.t
    if (pushing && r.phase < this.lastBeat - 0.5 && this.race.t > 0 && dt > 0) emit('stroke', r.v); this.lastBeat = r.phase
    if (r.splits.length > this.splits) {
      this.splits = r.splits.length; const k = this.splits - 1, t = r.splits[k]!, interval = this.race.racers.some((q) => q.spec.startAt > 0) && !this.setup.pursuit, val = (q: Racer) => q.splits[k]! - (interval ? q.spec.startAt : 0), done = this.race.racers.filter((q) => q.splits.length > k), best = Math.min(...done.filter((q) => q !== r).map(val), Infinity), mine = interval ? t - r.spec.startAt : t
      h.split = { label: `${(this.race.splitDist[k]! / 1000).toFixed(1).replace('.', ',')} km`, gap: Number.isFinite(best) ? mine - best : 0, rank: done.filter((q) => val(q) < mine).length + 1, at: this.race.t }; emit('split')
    }
    if (this.lastRank && r.rank < this.lastRank && this.race.t > 5 && r.started) { this.count.overtakes++; emit('overtake', r.rank) } this.lastRank = r.rank; if (h.speed > this.count.top) this.count.top = h.speed
    if (this.setup.live) this.liveHud(h, r)
    if (this.stage.t > this.boardAt) { this.boardAt = this.stage.t + 1; this.stage.venue!.announce(raceBoard(this.race, r, h.total)) }
  }
  /** How much the bend ahead asks for: 1 = faster than the skis hold, sign = side. */
  private bendAhead(r: Racer): number {
    const at = r.dist + clamp(r.v * 0.8, 4, 14), kap = this.course.at(this.course.curv, at); if (Math.abs(kap) < 0.008) return 0
    return Math.sign(kap) * clamp01((r.v / safeSpeed(this.race, r) - 0.82) / 0.2)
  }
  private beatRing(dt: number) {
    if (!this.ring) return
    const h = this.hud, a = this.actors.find((q) => q.r.id === this.focusId)!, since = this.race.t - h.tapAt, good = h.tap === 'perfect' || h.tap === 'good', p = this.stage.focus
    this.ring.place(this.tmp.set(p.x, p.y - 0.6, p.z), a.hd, h.grade)
    this.ring.show({ beat: h.beat, flash: since >= 0 && since < 0.35 ? 1 - since / 0.35 : 0, tone: h.tap === 'none' || since > 0.35 ? 'good' : good ? 'good' : 'bad', visible: h.stage === 'run' && h.beatOn && !h.tuckable && h.startIn <= 0 && a.m.visible }, Math.max(dt, 1e-3))
  }
  private camera(dt: number) {
    const st = this.stage, F = st.focus, h = this.hud, a = this.actors.find((q) => q.r.id === this.focusId)!, r = a.r, pos = new THREE.Vector3(), look = new THREE.Vector3(); let fov = 54, rate = 8
    const g = gradeAt(this.race, r.dist + 6), ahead = this.course.pos(r.dist + clamp(r.v * 0.9, 4, 11), r.d * 0.6); this.camHd += wrapAngle(Math.atan2(ahead.x - F.x, ahead.z - F.z) - this.camHd) * damp(0, 1, 5.5, dt)
    const sx = Math.sin(this.camHd), sz = Math.cos(this.camHd), mode = this.setup.camera
    if (h.stage === 'intro') { const q = smooth(this.t / 4.2), an = this.camHd + lerp(2.5, 3.6, q), R = lerp(17, 6.5, q); pos.set(F.x + Math.sin(an) * R, F.y + lerp(5.5, 1.1, q), F.z + Math.cos(an) * R); look.set(F.x, F.y + 0.3, F.z); fov = 40; rate = this.cut ? 0 : 20 }
    else if ((h.stage === 'finish' || h.stage === 'over') && !this.setup.part) { const fz = 40, L = this.course.pos(0, 0); pos.set(L.x + 15, L.h + 2.3, fz - 3.4); look.set(F.x, F.y + 0.45, F.z); fov = clamp(185 / Math.max(5, Math.hypot(F.x - pos.x, F.z - pos.z)), 12, 44); rate = this.cut ? 0 : 6 }
    else {
      const shot = { pos, look, fov, rate }, view = { at: F, sx, sz, grade: g, speed: r.v }; if (mode === 'tv' && h.stage === 'run') this.tv.film(r.dist, view, shot, st.t); else raceShot(mode, view, shot, smoothstep(8, 16, r.v))
      fov = shot.fov; rate = this.cut ? 0 : shot.rate
    }
    if (h.stage === 'run') orbit(pos, look, F, this.look)
    st.shift = h.stage === 'run' || h.stage === 'count' ? SHIFT : NO_SHIFT; st.aim({ pos, look, fov, blur: h.stage === 'run' || h.stage === 'count' ? 0 : 1.6 }, rate, dt); this.cut = false
  }
  /** The inputs of the player together with the push scheme they were made for. */
  recording() { return markTape(this.hud.scheme, this.tape.toString()) }
  /** Runs the rest of the field to the line without drawing it. */
  finishField() { let n = 0; while (!this.race.done && n++ < 60000) stepRace(this.race, this.me && !this.me.finished ? { [this.me.id]: this.input } : {}, 0.05); return this.race }
  private liveHud(h: RaceHud, r: Racer) {
    const ahead = this.shadows.filter((s) => (s.time && r.finished ? s.time < r.time : s.time ? !r.finished || s.time < r.time : s.dist > r.dist)).sort((a, b) => a.dist - b.dist), rest = this.shadows.filter((s) => !ahead.includes(s)).sort((a, b) => b.dist - a.dist), A = ahead[0], B = rest[0]
    h.natA = h.natB = ''; h.rank = ahead.length + 1; h.field = this.shadows.length + 1; const v = Math.max(3, r.v); h.nameA = A?.name ?? ''; h.gapA = A && !A.time ? Math.max(0, (A.dist - r.dist) / v) : NaN; h.nameB = B?.name ?? ''; h.gapB = B && !B.time ? Math.max(0, (r.dist - B.dist) / v) : NaN
  }
  /** Track positions of ghost and remote skiers for the course map. */
  get others(): number[] { return this.shadows.map((s) => s.dist) }
  dispose() { this.ring?.dispose(); for (const s of this.shadows) { s.m.removeFromParent(); s.m.dispose() } for (const a of this.actors) { a.m.removeFromParent(); a.m.dispose() } if (this.ghost) { this.ghost.m.removeFromParent(); this.ghost.m.dispose() } setGameKeys(false) }
}
