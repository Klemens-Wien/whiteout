import { describe, expect, it } from 'vitest'
import { REAL_VENUES } from '../src/data/venues.ts'
import { LESSONS, findStretch, lessonsFor } from '../src/game/lessons.ts'
import { ACTIONS, DEFAULT_KEYS, DEFAULT_PAD, assign, completeBindings, unassigned } from '../src/input/actions.ts'
import type { Controls } from '../src/input/controls.ts'
import { shape } from '../src/input/gamepad.ts'
import { JumpIntent, type JumpIntentOptions } from '../src/input/jumpIntent.ts'
import { LEVELS, levelOf, playerControl, raceOptions, type ControlLevel } from '../src/input/levels.ts'
import { RaceIntent } from '../src/input/raceIntent.ts'
import { DEFAULTS, freshSave, migrate } from '../src/state/save.ts'
import { buildCourse } from '../src/sim/course.ts'
import { newJump, startJump, stepJump, timeToGround, TAKEOFF_TIME, TELEMARK_TIME, type JumpState } from '../src/sim/jump.ts'
import { RACE_DT, idleInput, makeRace, stepRace, type Race } from '../src/sim/race.ts'
import { markTape, quantJump, quantRace, raceTape, splitTape } from '../src/sim/replay.ts'
import { naturalLength, type PushScheme } from '../src/sim/stroke.ts'
import { TRIAL_ATHLETE, jumpTrial, parseBoard, raceTrial, verify } from '../src/sim/trial.ts'
import { PAD, frameOf, type PadKind } from '../src/ui/pad/layout.ts'

const course = buildCourse(REAL_VENUES[3]!.courses[1]!)
const idle = (): Controls => ({ x: 0, y: 0, a: false, b: false, c: false, d: false, pace: 0.56, look: 0 })
const solo = (scheme: PushScheme, assist = { corner: 1, rhythm: 0.4, carry: 0 }): Race => makeRace({ course, entries: [{ id: 'me', legs: [{ athlete: TRIAL_ATHLETE, dist: course.length }], startAt: 0, grid: 0, form: 1, wax: 1, isPlayer: true, scheme }], distance: course.length, mu: 0.027, rho: 1.15, wind: 0, seed: 3, gridCols: 1, reserveScale: 0.4, assist })
/** Skis one stadium lap; `interval` in natural stroke lengths, 0 = never push. */
function lap(interval: number, level: ControlLevel = 'standard'): { race: Race; time: number; tape: string } {
  const setup = LEVELS[level], race = solo('stroke', { ...playerControl(setup), corner: 1 } as never), me = race.racers[0]!, intent = new RaceIntent(raceOptions(setup)), tape = raceTape(), controls = idle()
  let since = 9
  while (!me.finished && race.t < 600) {
    since += RACE_DT; controls.a = false; controls.x = Math.max(-1, Math.min(1, -me.d * 0.9 - me.vd * 0.4))
    if (interval > 0 && since >= interval * naturalLength(course.at(course.grade, me.dist))) { controls.a = true; since = 0 }
    const input = quantRace(intent.read(controls, race, me, RACE_DT)); tape.push(input); stepRace(race, { me: input })
  }
  return { race, time: me.finished ? me.time : Infinity, tape: markTape('stroke', tape.toString()) }
}

describe('stroke scheme', () => {
  const calm = lap(1)
  it('moves only when the player pushes', () => { expect(lap(0).time).toBe(Infinity); expect(calm.time).toBeLessThan(200) })
  it('makes a shorter stroke faster and more expensive', () => { const fast = lap(0.72); expect(fast.time).toBeLessThan(calm.time - 3); expect(fast.race.racers[0]!.body.reserve).toBeLessThan(calm.race.racers[0]!.body.reserve) })
  it('never rewards hammering', () => { const hammer = lap(0.15); expect(hammer.time).toBeGreaterThan(lap(0.72).time); expect(hammer.race.racers[0]!.rhythm).toBeLessThan(0) })
  it('lets the easy level continue alone for a few strokes only', () => {
    const race = solo('stroke', { corner: 1, rhythm: 1, carry: 3 }), me = race.racers[0]!; let automatic = 0
    for (let i = 0; i < 60 * 20; i++) { stepRace(race, { me: { ...idleInput(), push: i === 30 } }); if (me.stroke!.pushed && me.stroke!.carried > 0) automatic++ }
    expect(automatic).toBe(3)
  })
  it('does not count a pause of a frame without a step twice', () => {
    const race = solo('stroke'), me = race.racers[0]!; let pushes = 0
    for (let i = 0; i < 240; i++) { stepRace(race, { me: { ...idleInput(), push: i >= 60 && i < 200 } }); if (me.stroke!.pushed) pushes++ }
    expect(pushes).toBe(1)
  })
  it('charges in the load scheme and fires on release', () => {
    const race = solo('load'), me = race.racers[0]!; const fired: number[] = []
    for (let i = 0; i < 120; i++) { stepRace(race, { me: { ...idleInput(), push: i >= 30 && i < 60 } }); if (me.stroke!.pushed) fired.push(i) }
    expect(fired).toEqual([60]); expect(me.stroke!.depth).toBeGreaterThan(0.9)
  })
})

describe('recorded races', () => {
  it('carry their push scheme and re-run to the same time', () => {
    const board = parseBoard('race:ramsau:1'), race = raceTrial(board, 'stroke'), me = race.racers[0]!, C = race.spec.course, tape = raceTape(); let since = 9
    while (!me.finished && race.t < 600) { since += RACE_DT; const push = since > 0.9 * naturalLength(C.at(C.grade, me.dist)); if (push) since = 0; const input = quantRace({ ...idleInput(), steer: Math.max(-1, Math.min(1, -me.d * 0.9 - me.vd * 0.4)), push }); tape.push(input); stepRace(race, { me: input }) }
    const marked = markTape('stroke', tape.toString()); expect(marked.startsWith('s!')).toBe(true); expect(verify(board, marked).value).toBeCloseTo(me.time, 1); expect(() => verify(board, tape.toString())).toThrow()
  })
  it('reads old tapes as the beat scheme and refuses unknown marks', () => { expect(splitTape('a 1 b 2')).toEqual({ scheme: 'beat', data: 'a 1 b 2' }); expect(() => splitTape('x!a 1')).toThrow() })
})

describe('jump controls', () => {
  const { env, params } = jumpTrial(parseBoard('jump:ramsau:0')), options = (part: Partial<JumpIntentOptions> = {}): JumpIntentOptions => ({ takeoff: 'release', autoJump: false, autoLand: false, holdLanding: false, ...part })
  /** Plays one jump; `thumb` decides from the cue whether the push button is down. */
  function play(opts: JumpIntentOptions, thumb: (s: JumpState, takeoff: number, landing: number) => boolean) {
    const s = newJump(env), intent = new JumpIntent(opts, true), controls = idle(), clip = (v: number) => Math.max(-1, Math.min(1, v)); startJump(s)
    for (let i = 0; i < 120 * 40 && s.phase !== 'done'; i++) {
      const takeoff = s.phase === 'inrun' && s.v > 1 ? s.dist / s.v - TAKEOFF_TIME : 9, landing = s.phase === 'flight' ? timeToGround(s, env.hill) - TELEMARK_TIME - 0.1 : 9
      controls.x = clip(-2.4 * s.r - 0.9 * s.rd); controls.y = clip(-2.4 * (s.p - 0.1) - 0.9 * s.pd); controls.a = thumb(s, takeoff, landing)
      stepJump(s, quantJump(intent.read(controls, s, { takeoff, landing })), env, params)
    }
    return s
  }
  const hold = (s: JumpState, takeoff: number, landing: number) => (s.phase === 'inrun' ? takeoff > 0 : landing <= 0)
  it('jumps on release at the edge and lands a telemark', () => { const s = play(options(), hold); expect(Math.abs(s.pressErr)).toBeLessThan(0.02); expect(s.crashed).toBe(false); expect(s.telemark).toBeGreaterThan(0.7) })
  it('forgives a slip early in the in-run but costs speed', () => {
    const clean = play(options(), hold), slip = play(options(), (s, takeoff, landing) => (s.phase === 'inrun' && s.t > 1 && s.t < 3.5 ? false : hold(s, takeoff, landing)))
    expect(Math.abs(slip.pressErr)).toBeLessThan(0.02); expect(slip.takeoffV).toBeLessThan(clean.takeoffV)
  })
  it('accepts a tap when chosen', () => { const s = play(options({ takeoff: 'tap' }), (q, takeoff, landing) => (q.phase === 'inrun' ? takeoff <= 0 : landing <= 0 && q.phase === 'flight')); expect(Math.abs(s.pressErr)).toBeLessThan(0.02) })
  it('helps on the easy level when nothing is pressed', () => { const s = play(options({ takeoff: 'tap', autoJump: true, autoLand: true }), () => false); expect(s.pressed).toBe(true); expect(s.mode).toBe('telemark'); expect(s.crashed).toBe(false) })
  it('needs the hold after touchdown on the expert level', () => { const s = play(options({ holdLanding: true }), (q, takeoff, landing) => (q.phase === 'outrun' ? false : hold(q, takeoff, landing))); expect(s.telemark).toBeLessThan(0.2) })
})

describe('devices and settings', () => {
  it('binds keys without collisions inside a scene', () => {
    const moved = assign(DEFAULT_KEYS, 'push', 'KeyA'); expect(moved.push).toEqual(['KeyA', 'Space']); expect(moved.left).toEqual(['ArrowLeft'])
    const shared = assign(DEFAULT_KEYS, 'brake', 'ShiftLeft'); expect(shared.second).toContain('ShiftLeft'); expect(unassigned(assign(assign(DEFAULT_KEYS, 'camera', 'Space'), 'camera', 'KeyC'))).toEqual(['push'])
  })
  it('fills missing bindings and covers every action', () => { expect(completeBindings({ push: ['KeyF'] }, DEFAULT_KEYS).push).toEqual(['KeyF']); expect(unassigned(DEFAULT_KEYS)).toEqual([]); for (const action of ACTIONS) if (!action.startsWith('look')) expect(DEFAULT_PAD[action].length).toBeGreaterThan(0) })
  it('shapes the gamepad stick', () => { const t = { dead: 0.12, sens: 1 }; expect(shape(0.1, t)).toBe(0); expect(shape(1, t)).toBe(1); expect(shape(-1, t)).toBe(-1); expect(shape(0.5, t)).toBeLessThan(0.5) })
  it('starts on the standard level and keeps old saves', () => {
    expect(levelOf(DEFAULTS)).toBe('standard'); expect(levelOf({ ...DEFAULTS, balance: 0.2 })).toBe(null)
    const old = JSON.parse(JSON.stringify(freshSave())) as { settings: Record<string, unknown> }; delete old.settings.scheme; delete old.settings.keys; old.settings.camRace = 'heli'
    const save = migrate(old)!; expect(save.settings.scheme).toBe('poles'); expect(save.settings.camRace).toBe('heli')
  })
  it('keeps the touch controls apart and on a small phone screen', () => {
    for (const kind of ['jump', 'poles', 'race'] as PadKind[]) for (const btnScale of [0.9, 1, 1.35]) {
      const boxes = PAD[kind].map((piece) => ({ id: piece.id, ...frameOf(kind, piece, { layout: {}, btnScale }) }))
      for (const a of boxes) { expect(Math.min(a.width, a.height)).toBeGreaterThanOrEqual(64); expect(a.x + a.width).toBeLessThan(667 / 2) }
      for (const a of boxes) for (const b of boxes) if (a.id < b.id) {
        const round = a.id !== 'pace' && b.id !== 'pace', centre = (f: typeof a) => [f.x + f.width / 2, f.y + f.height / 2] as const, [ax, ay] = centre(a), [bx, by] = centre(b)
        const apart = round ? Math.hypot(ax - bx, ay - by) >= (a.width + b.width) / 2 : a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y
        expect(apart, `${kind}: ${a.id} / ${b.id}`).toBe(true)
      }
    }
  })
})

describe('lessons', () => {
  it('has lessons for every scheme that begin on suitable ground', () => {
    expect(lessonsFor('poles')).toHaveLength(9); expect(lessonsFor('stroke')).toHaveLength(8)
    for (const venue of REAL_VENUES) { const loop = buildCourse(venue.courses[0]!); expect(findStretch(loop, 90, (grade) => Math.abs(grade) < 0.035), venue.id).not.toBeNull(); for (const lesson of LESSONS) if (lesson.scene === 'race') { const start = lesson.start(loop); expect(start.dist).toBeGreaterThan(0); expect(start.dist).toBeLessThan(loop.length * 1.2) } }
  })
  it('can be passed by doing what the lesson asks', () => {
    const loop = buildCourse(REAL_VENUES[3]!.courses[0]!)
    for (const lesson of lessonsFor('stroke')) {
      if (lesson.scene !== 'race') continue
      const start = lesson.start(loop), race = makeRace({ course: loop, entries: [{ id: 'me', legs: [{ athlete: TRIAL_ATHLETE, dist: 9000 }], startAt: 0, grid: 0, form: 1, wax: 1, isPlayer: true, scheme: 'stroke' }], distance: 9000, mu: 0.027, rho: 1.15, wind: 0, seed: 3, gridCols: 1, reserveScale: 0.5, assist: { corner: 1, rhythm: 0.4 } }), me = race.racers[0]!; Object.assign(me, { dist: start.dist, v: start.speed })
      const check = lesson.check(), intent = new RaceIntent({ autoTuck: true, autoBrake: true }), controls = idle(), factor = lesson.id === 'sprint' ? 0.66 : 0.95; let since = 9, progress = 0, side = 1
      while (progress < 1 && race.t < 120) {
        since += RACE_DT; controls.a = since > factor * naturalLength(loop.at(loop.grade, me.dist)); if (controls.a) since = 0
        if (Math.abs(me.d) > loop.spec.width / 2 - 1.4) side = -Math.sign(me.d); controls.x = lesson.id === 'steer' ? side : Math.max(-1, Math.min(1, -me.d * 0.9 - me.vd * 0.4))
        stepRace(race, { me: intent.read(controls, race, me, RACE_DT) }); progress = check(race, me, RACE_DT)
      }
      expect(progress, lesson.id).toBe(1)
    }
  })
})
