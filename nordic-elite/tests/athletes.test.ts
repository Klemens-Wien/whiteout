import { describe, expect, it } from 'vitest'
import { REAL_ATHLETES, legends, originOf, realAthlete, toAthlete } from '../src/data/athletes/index.ts'
import { NATIONS } from '../src/data/nations.ts'
import { makeRoster } from '../src/data/roster.ts'
import { SKILL_KEYS, fullName } from '../src/sim/athlete.ts'
import { fieldFor, isJunior } from '../src/sim/season.ts'

const NATION_CODES = NATIONS.map((n) => n.code)

describe('real athletes', () => {
  it('states a source and at least one achievement for everybody', () => {
    for (const a of REAL_ATHLETES) {
      expect(a.sources.length, a.id).toBeGreaterThan(0)
      expect(a.sources.every((s) => s.startsWith('https://')), a.id).toBe(true)
      expect(a.achievements.length, a.id).toBeGreaterThan(0)
      expect(NATION_CODES, a.id).toContain(a.nation)
    }
  })
  it('either knows the birth date from a source or marks the year as an assumption', () => {
    for (const a of REAL_ATHLETES) expect(Boolean(a.born) !== Boolean(a.assumedBirthYear), a.id).toBe(true)
  })
  it('has unique ids and names', () => {
    expect(new Set(REAL_ATHLETES.map((a) => a.id)).size).toBe(REAL_ATHLETES.length)
    expect(new Set(REAL_ATHLETES.map((a) => a.first + a.last)).size).toBe(REAL_ATHLETES.length)
  })
  it('turns records into playable athletes with skills in range, the same on every device', () => {
    for (const real of REAL_ATHLETES) {
      const a = toAthlete(real)
      expect(a).toEqual(toAthlete(real))
      for (const key of SKILL_KEYS) { expect(a.skills[key]).toBeGreaterThan(40); expect(a.skills[key]).toBeLessThanOrEqual(97) }
    }
  })
})

describe('world field with real athletes', () => {
  const mixed = makeRoster(1, 2026), invented = makeRoster(1, 2026, { real: false })
  it('keeps the size of the field and contains every active athlete once', () => {
    expect(mixed).toHaveLength(invented.length)
    const active = REAL_ATHLETES.filter((a) => a.status === 'active').map((a) => a.id)
    expect(mixed.filter((a) => originOf(a.id) === 'active').map((a) => a.id).sort()).toEqual(active.sort())
  })
  it('leaves former athletes out of the field', () => {
    expect(mixed.some((a) => originOf(a.id) === 'former')).toBe(false)
    expect(legends().every((a) => originOf(a.id) === 'former')).toBe(true)
  })
  it('never gives an invented athlete the name of a real one', () => {
    const names = new Set(REAL_ATHLETES.map(fullName))
    for (let seed = 1; seed <= 40; seed++) expect(makeRoster(seed, 2026, { real: false }).some((a) => names.has(fullName(a)))).toBe(false)
  })
  it('keeps World Cup athletes out of the junior cup', () => {
    const juniors = fieldFor('junior', mixed, 'w', 2026, 40)
    expect(juniors.every((a) => isJunior(a, 2026) && originOf(a.id) === 'fictional')).toBe(true)
  })
  it('finds a record by id only', () => {
    expect(realAthlete('r-lamparter')?.last).toBe('Lamparter')
    expect(realAthlete('r-lamparter~2030')).toBeUndefined()
  })
})
