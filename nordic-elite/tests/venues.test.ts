import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { REAL, SITES } from '../src/data/sites.ts'
import { HOME_VENUES, REAL_VENUES, VENUES, rollConditions, venueById } from '../src/data/venues.ts'
import { worldCalendar } from '../src/sim/season.ts'
import { buildCourse } from '../src/sim/course.ts'
import { buildHill } from '../src/sim/hill.ts'

const NAMED = ['ruka', 'granasen', 'lillehammer', 'ramsau', 'seefeld', 'fiemme', 'oberstdorf', 'schonach', 'lakeplacid', 'kulm']
const LOOP: Record<string, { length: number; climb: number }> = { kulm: { length: 1250, climb: 16 } }, OF_2500 = { length: 2500, climb: 50 }

describe('real venues', () => {
  it('has every place from the brief', () => { expect(REAL_VENUES.map((v) => v.id).sort()).toEqual([...NAMED].sort()) })
  it('keeps a terrain for the hill and one for the ski stadium', () => { for (const id of NAMED) { for (const site of [REAL[id]!.jump.site, REAL[id]!.race.site]) { expect(SITES[site], id).toBeDefined(); for (const part of ['_a.png', '_b.png', '.json']) expect(existsSync(new URL(`../public/assets/venues/${site}${part}`, import.meta.url)), site + part).toBe(true) } } })
  it('names sources and separates published figures from approximations', () => {
    for (const venue of REAL_VENUES) {
      const real = venue.real!
      expect(real.sources.length, venue.id).toBeGreaterThan(0); for (const [, url] of real.sources) expect(url).toMatch(/^https:\/\//)
      expect(real.facts.some((f) => f.ok)).toBe(true); expect(real.facts.some((f) => !f.ok)).toBe(true); expect(real.note).toContain('abweichen')
    }
  })
  it('builds each hill with its own published size', () => {
    for (const venue of REAL_VENUES) for (const spec of venue.hills) {
      const hill = buildHill(spec); expect(hill.landDist(hill.xK), spec.name).toBeCloseTo(spec.k, 0); expect(hill.landDist(hill.xL), spec.name).toBeCloseTo(spec.hs, 0); expect(spec.hs).toBeGreaterThan(spec.k)
    }
    const sizes = Object.fromEntries(REAL_VENUES.map((v) => [v.id, `${v.hills[0]!.k}/${v.hills[0]!.hs}`]))
    expect(sizes).toMatchObject({ ruka: '120/142', granasen: '124/138', lillehammer: '123/140', ramsau: '90/98', seefeld: '99/109', oberstdorf: '120/137', schonach: '90/100', lakeplacid: '115/128', kulm: '200/235' })
  })
  it('gives every place its own skiable loop', () => {
    const climbs = new Set<number>()
    for (const venue of REAL_VENUES) {
      const loop = buildCourse(venue.courses[0]!); climbs.add(Math.round(loop.climb))
      const own = LOOP[venue.id] ?? OF_2500; expect(loop.length, venue.id).toBe(own.length); expect(loop.climb, venue.id).toBeGreaterThan(own.climb); expect(Math.max(...loop.grade), venue.id).toBeLessThan(0.21); expect(Math.min(...loop.grade), venue.id).toBeGreaterThan(-0.23)
      expect(Math.max(...loop.curv.map(Math.abs)), venue.id).toBeLessThan(0.14)
    }
    expect(climbs.size).toBeGreaterThan(6)
  })
  it('never sends skiers along their own track and keeps crossings level', () => {
    for (const venue of REAL_VENUES) {
      const loop = buildCourse(venue.courses[0]!), apart = 60 / loop.step; let meetings = 0
      for (let i = 0; i < loop.n; i += 3) for (let k = i + 30; k < loop.n; k += 3) {
        if (Math.min(k - i, loop.n - k + i) < apart || Math.hypot(loop.x[i]! - loop.x[k]!, loop.z[i]! - loop.z[k]!) > 6) continue
        meetings++; expect(Math.abs(loop.h[i]! - loop.h[k]!), venue.id).toBeLessThan(1)
      }
      expect(meetings, venue.id).toBeLessThan(6)
    }
  })
  it('marks invented places as such and finds every calendar entry', () => {
    expect(HOME_VENUES.every((v) => v.real === undefined)).toBe(true); expect(new Set(VENUES.map((v) => v.id)).size).toBe(VENUES.length)
    for (const event of worldCalendar(5, 2026)) { const venue = venueById(event.venue); expect(venue.id).toBe(event.venue); expect(venue.hills[Math.min(event.hill, venue.hills.length - 1)]).toBeDefined() }
  })
  it('rolls weather that fits winter', () => { for (const venue of VENUES) for (let seed = 0; seed < 20; seed++) { const day = rollConditions(venue, seed); expect(day.tempC).toBeLessThan(10); expect(day.tempC).toBeGreaterThan(-35) } })
})
