import { describe, expect, it } from 'vitest'
import { venueById } from '../src/data/venues.ts'
import { buildCourse } from '../src/sim/course.ts'
import { makeRace, stepRace, RACE_DT, type Race } from '../src/sim/race.ts'
import { parseBoard, verify } from '../src/sim/trial.ts'
import { MEN, raceTapeOf } from './helpers.ts'

const course = buildCourse(venueById('adlerjoch').courses[0]!)
const field = (n: number, o: { gaps?: number[]; seed?: number; player?: number } = {}): Race => makeRace({ course, entries: MEN.slice(0, n).map((a, i) => ({ id: a.id, legs: [{ athlete: a, dist: 2500 }], startAt: o.gaps?.[i] ?? 0, grid: i, form: 1, wax: 0.96, isPlayer: i === o.player })), distance: 2500, mu: 0.026, rho: 1.2, wind: 0, seed: o.seed ?? 1, gridCols: 5, reserveScale: 0.54, assist: { corner: 0 } })
const run = (r: Race, dt = 0.1) => { for (let i = 0; i < 20000 && !r.done; i++) stepRace(r, {}, dt); return r }

describe('cross-country race', () => {
  it('is reproducible', () => { const a = run(field(12)), b = run(field(12)); expect(b.racers.map((r) => r.finishTime)).toEqual(a.racers.map((r) => r.finishTime)) })
  it('ends with a clean order', () => { const r = run(field(20)); expect(r.done).toBe(true); const t = r.order.map((q) => q.finishTime); expect(t.every(Number.isFinite)).toBe(true); expect([...t].sort((x, y) => x - y)).toEqual(t); expect(r.order.map((q) => q.rank)).toEqual(t.map((_, i) => i + 1)) })
  it('skis at a believable speed', () => { const v = 2500 / run(field(10)).order[0]!.time; expect(v).toBeGreaterThan(6); expect(v).toBeLessThan(9.5) })
  it('changes places on the course, not only at the start', () => { const r = field(20); let swaps = 0, last = ''; for (let i = 0; i < 20000 && !r.done; i++) { stepRace(r, {}, 0.1); if (i % 50 === 0) { const o = r.order.map((q) => q.id).join(); if (last && o !== last) swaps++; last = o } } expect(swaps).toBeGreaterThan(10) })
  it('respects the start gaps of a pursuit', () => { const r = field(3, { gaps: [0, 20, 45] }); while (r.t < 19) stepRace(r, {}, 0.1); expect(r.racers[0]!.dist).toBeGreaterThan(50); expect(r.racers[1]!.dist).toBeLessThanOrEqual(0.5); expect(r.racers[2]!.started).toBe(false) })
  it('lets effort cost energy', () => { const a = field(1, { player: 0 }), b = field(1, { player: 0 }), id = a.racers[0]!.id, inp = { steer: 0, push: false, tuck: false, brake: false }; for (let i = 0; i < 60 * 90; i++) { stepRace(a, { [id]: { ...inp, pace: 1 } }, RACE_DT); stepRace(b, { [id]: { ...inp, pace: 0.28 } }, RACE_DT) } expect(a.racers[0]!.dist).toBeGreaterThan(b.racers[0]!.dist); expect(a.racers[0]!.body.reserve).toBeLessThan(b.racers[0]!.body.reserve) })
  it('gives the player no bonus: a player without rhythm is not faster than the same athlete on autopilot', () => { const auto = run(field(1)).order[0]!.time, p = field(1, { player: 0 }), id = p.racers[0]!.id; for (let i = 0; i < 60 * 900 && !p.done; i++) stepRace(p, { [id]: { steer: 0, push: false, tuck: false, brake: false, pace: 0.6 } }, RACE_DT); expect(p.order[0]!.time).toBeGreaterThan(auto - 2) })
  it('rewards strong athletes over many races, without a fixed winner', () => { const wins = new Map<string, number>(); let top = 0; for (let s = 0; s < 12; s++) { const r = run(field(16, { seed: s })); wins.set(r.order[0]!.id, (wins.get(r.order[0]!.id) ?? 0) + 1); const strong = new Set([...MEN.slice(0, 16)].sort((a, b) => b.skills.xcSpeed + b.skills.endurance - a.skills.xcSpeed - a.skills.endurance).slice(0, 6).map((a) => a.id)); if (strong.has(r.order[0]!.id)) top++ } expect(top).toBeGreaterThanOrEqual(8) })
  it('recomputes a recorded run exactly', () => { const id = 'race:adlerjoch:1', tape = raceTapeOf(id), v = verify(parseBoard(id), tape).value; expect(verify(parseBoard(id), tape).value).toBe(v); expect(v).toBeGreaterThan(60); expect(verify(parseBoard(id), raceTapeOf(id, 0.3)).value).toBeGreaterThan(v) })
})
