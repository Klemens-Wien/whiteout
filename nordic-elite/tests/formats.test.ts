import { describe, expect, it } from 'vitest'
import { COMPACT_GAPS, FORMATS, TEAM_POINTS, WC_POINTS, isCombined, type FormatId } from '../src/data/rules.ts'
import { VENUES } from '../src/data/venues.ts'
import { bestWax, waxFactor, type WaxId } from '../src/sim/competition.ts'
import { worldCalendar } from '../src/sim/season.ts'
import { MEN, makeComp } from './helpers.ts'

describe('formats', () => {
  for (const f of Object.keys(FORMATS) as FormatId[]) it(`${FORMATS[f].name} runs from the first jump to the final list`, () => {
    const c = makeComp(f), r = c.simulateAll(); expect(c.done).toBe(true); expect(r).toHaveLength(c.spec.entries.length); expect(new Set(r.map((s) => s.entry.id)).size).toBe(r.length)
    expect(r[0]!.rank).toBe(1); expect(r[0]!.gap).toBe(0); for (let i = 1; i < r.length; i++) expect(r[i]!.rank).toBeGreaterThanOrEqual(r[i - 1]!.rank)
  })
  it('turns jump points into start gaps: 4 s per point in the individual', () => { const c = makeComp('gundersen', 5, { length: 'full', venue: 0 }); c.runJumps(0); const st = c.jumpStandings(), best = st[0]!.points; c.finishJump(); expect(c.scale).toBeCloseTo(1, 1); for (const s of st) expect(c.startGaps[s.entry.id]!).toBeCloseTo((best - s.points) * 4 * c.scale, 0) })
  it('uses fixed gaps by rank in the compact', () => { expect(COMPACT_GAPS.slice(0, 5)).toEqual([0, 6, 12, 17, 22]); expect(COMPACT_GAPS.every((g, i) => !i || g >= COMPACT_GAPS[i - 1]!)).toBe(true); const c = makeComp('compact', 9, { length: 'full' }); c.runJumps(0); c.finishJump(); const st = c.jumpStandings(); expect(c.startGaps[st[1]!.entry.id]! / c.scale).toBeCloseTo(st[1]!.rank === 1 ? 0 : 6, 0) })
  it('sends 30, 20 and 10 athletes into the rounds of the elimination race', () => { const c = makeComp('elimination'); c.runJumps(0); c.finishJump(); const n: number[] = []; while (!c.done) { n.push(c.raceField().length); c.simulateRace() } expect(n).toEqual([30, 20, 10]) })
  it('races first in the mass start and decides on the hill', () => { const c = makeComp('mass'); expect(c.current!.kind).toBe('race'); c.simulateRace(); expect(c.current!.kind).toBe('jump'); c.runJumps(0); c.finishJump(); expect(c.done).toBe(true); expect(c.final[0]!.points).toBeGreaterThanOrEqual(c.final[1]!.points) })
  it('gives the same result for the same seed and another one for another seed', () => { const a = makeComp('gundersen', 1).simulateAll().map((s) => s.entry.id), b = makeComp('gundersen', 1).simulateAll().map((s) => s.entry.id), d = makeComp('gundersen', 2).simulateAll().map((s) => s.entry.id); expect(b).toEqual(a); expect(d).not.toEqual(a) })
  it('has no predetermined winner, yet the best are in front', () => { const w = Array.from({ length: 14 }, (_, i) => makeComp('gundersen', 200 + i, { venue: i }).simulateAll()), winners = new Set(w.map((r) => r[0]!.entry.id)), rank = new Map(MEN.map((a, i) => [a.id, i])); expect(winners.size).toBeGreaterThanOrEqual(3); expect(w.reduce((n, r) => n + rank.get(r[0]!.entry.id)!, 0) / w.length).toBeLessThan(9) })
  it('treats the player like everybody else', () => { const id = MEN[7]!.id, a = makeComp('gundersen', 3), b = makeComp('gundersen', 3, { player: id }); a.simulateAll(); b.simulateAll(); expect(b.jumps.map((j) => j.score.total)).toEqual(a.jumps.map((j) => j.score.total)); expect(b.dayForm(MEN[7]!)).toEqual(a.dayForm(MEN[7]!)) })
  it('follows the World Cup points', () => { expect(WC_POINTS.slice(0, 11)).toEqual([100, 90, 80, 70, 60, 55, 52, 49, 46, 43, 40]); expect(WC_POINTS).toHaveLength(40); expect(WC_POINTS[39]).toBe(1); expect(TEAM_POINTS.every((p, i) => !i || p < TEAM_POINTS[i - 1]!)).toBe(true) })
  it('makes the choice of wax matter', () => { const c = { weather: 'sun', tempC: -14, altitude: 900, wind: { mean: 0, gust: 0, cross: 0 }, snow: 'cold', hour: 12 } as const, best = bestWax(c); expect(best).toBe('cold'); expect((['universal', 'wet'] as WaxId[]).every((w) => waxFactor(w, c) > waxFactor(best, c))).toBe(true) })
  it('offers K70, K90, K120 and K140 hills', () => { const k = new Set(VENUES.flatMap((v) => v.hills.map((h) => h.k))); for (const n of [70, 90, 120, 140]) expect(k.has(n)).toBe(true) })
})
describe('single disciplines', () => {
  it('jumps twice without a race; the best 30 of the first round start again, the leader last', () => {
    const c = makeComp('jumping'); expect(c.stages.map((s) => s.kind)).toEqual(['jump', 'jump']); c.runJumps(0); c.finishJump()
    const first = c.jumpStandings(), order = c.jumpOrder(); expect(order).toHaveLength(Math.min(30, c.spec.entries.length)); expect(order.at(-1)!.entry.id).toBe(first[0]!.entry.id)
    c.runJumps(0); c.finishJump(); expect(c.done).toBe(true); expect(c.races).toHaveLength(0)
    for (const s of c.final) expect(s.gap).toBeCloseTo(c.final[0]!.points - s.points, 5)
  })
  it('races without a jump: the first across the line wins', () => {
    const c = makeComp('skiing'); expect(c.stages.map((s) => s.kind)).toEqual(['race']); c.simulateRace(); expect(c.done).toBe(true); expect(c.jumps).toHaveLength(0)
    const times = c.final.map((s) => s.finish); expect(times).toEqual([...times].sort((a, b) => a - b))
  })
  it('leaves the single disciplines out of World Cup, championships and career', () => { expect(Object.values(FORMATS).filter((f) => !isCombined(f)).map((f) => f.id)).toEqual(['jumping', 'skiing']); for (const e of worldCalendar(1, 2026)) expect(isCombined(FORMATS[e.format])).toBe(true) })
})
