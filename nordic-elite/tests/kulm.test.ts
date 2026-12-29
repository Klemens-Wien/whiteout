import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { venueById } from '../src/data/venues.ts'
import { hillEnd, landHalf } from '../src/render/world/geo.ts'
import { buildRealGeo, type GroundMap, type Part } from '../src/render/world/realgeo.ts'
import { buildHill, pointsAtK } from '../src/sim/hill.ts'
import { MEN, makeComp } from './helpers.ts'
import { VENUES } from '../src/data/venues.ts'

const kulm = venueById('kulm'), index = VENUES.indexOf(kulm)
const flat = (h: number): GroundMap => ({ n: 3, size: 1300, h: new Float32Array(9).fill(h), tree: new Float32Array(9) })
const geoOf = (part: Part) => buildRealGeo(kulm, part, { id: 'kulm', near: flat(850), far: flat(850), buildings: [] })

describe('ski flying at the Kulm', () => {
  it('builds the slope of the FIS certificate', () => {
    const hill = buildHill(kulm.hills[0]!)
    expect(hill.xK).toBeCloseTo(170.9, 0); expect(-hill.yK).toBeCloseTo(103.2, 0); expect(-hill.yU).toBeGreaterThan(133); expect(-hill.yU).toBeLessThan(136)
  })
  it('gives 120 points at the K-point and 1.2 points for a metre, other hills 60', () => {
    expect(pointsAtK(200)).toBe(120); expect(pointsAtK(140)).toBe(60)
    const c = makeComp('compact', 3, { venue: index }); c.runJumps(0)
    for (const { score } of c.jumps) expect(score.distancePts).toBeCloseTo(120 + (score.distance - 200) * 1.2, 1)
  })
  it('lets the field land where it did on 27 February 2026: 178.5 to 236.5 m, half of it beyond 200 m', () => {
    const d = [11, 12, 13].flatMap((seed) => { const c = makeComp('compact', seed, { venue: index }); c.runJumps(0); return c.jumps.map((j) => j.score) }), all = d.map((s) => s.distance).sort((a, b) => a - b), at = (p: number) => all[Math.floor(p * (all.length - 1))]!
    expect(at(0.5)).toBeGreaterThan(193); expect(at(0.5)).toBeLessThan(214); expect(at(0.05)).toBeGreaterThan(165); expect(at(1)).toBeLessThan(248); expect(d.filter((s) => s.crashed).length / d.length).toBeLessThan(0.06)
  })
  it('skis the short loop six times over 7.5 km', () => {
    const c = makeComp('compact', 2, { length: 'full', venue: index }), race = c.spec.venue.courses[0]!, rd = c.stages.find((s) => s.race)!.race!
    expect(race.length).toBe(1250); expect(c.lapsOf(rd)).toBe(6); expect(c.distanceOf(rd)).toBe(7500); expect(c.labelOf(rd)).toContain('7,5 km'); expect(c.scale).toBe(1)
    const usual = makeComp('compact', 2, { length: 'full' }); expect(usual.lapsOf(rd)).toBe(3)
  })
  it('keeps the race loop off the prepared slope and the out-run free while they jump', () => {
    const race = geoOf('race'), hill = race.hills[0]!, loop = race.courses[0]!, end = hillEnd(hill)
    expect(end).toBeGreaterThan(hill.hill.xL + 20); expect(end).toBeLessThan(hill.hill.xU + 4)
    for (let i = 0; i < loop.n; i++) { const dx = loop.x[i]! - hill.x0, dz = loop.z[i]! - hill.z0, u = dx * hill.sin! + dz * hill.cos!, side = Math.abs(dx * hill.cos! - dz * hill.sin!); if (u > 0 && u < end) expect(side).toBeGreaterThan(landHalf(hill, u) + loop.spec.width / 2) }
    const jump = geoOf('jump'); expect(jump.courses).toHaveLength(0); expect(jump.stadium).toBeNull(); expect(hillEnd(jump.hills[0]!)).toBe(jump.hills[0]!.hill.xEnd)
  })
  it('names the event, its winner and what is only approximate', () => {
    const { facts, sources } = kulm.real!; expect(facts.some((f) => JSON.stringify(f).includes('Ilkka Herola'))).toBe(true); expect(sources.length).toBeGreaterThan(2); expect(MEN.length).toBeGreaterThan(30)
    expect(readFileSync('src/data/sites.ts', 'utf8')).toContain('outrun: true')
  })
})
