import type { Athlete } from '../../sim/athlete.ts'
import { SKILL_KEYS } from '../../sim/athlete.ts'
import { hashSeed, makeRng } from '../../sim/rng.ts'
import { ACTIVE_MEN } from './activeMen.ts'
import { ACTIVE_WOMEN } from './activeWomen.ts'
import { FORMER } from './former.ts'
import type { RealAthlete } from './types.ts'

export type { AthleteStatus, CareerStats, RealAthlete } from './types.ts'

export const REAL_ATHLETES: RealAthlete[] = [...ACTIVE_MEN, ...ACTIVE_WOMEN, ...FORMER]
const byId = new Map(REAL_ATHLETES.map((a) => [a.id, a]))
export const realAthlete = (id: string): RealAthlete | undefined => byId.get(id)
export const isActive = (a: RealAthlete) => a.status === 'active'

export type Origin = 'active' | 'former' | 'fictional'
export const originOf = (id: string): Origin => byId.get(id)?.status ?? 'fictional'

const JUMP_SKILLS = new Set(['jumpPower', 'jumpTech', 'flight', 'landing'])
const birthYearOf = (a: RealAthlete) => (a.born ? Number(a.born.slice(0, 4)) : a.assumedBirthYear!)

// Measured with tools/probe-season.ts: with a random mass of 61..68 kg an athlete of 62 kg won up to 11 of 14 events against equally rated rivals.
const NEUTRAL_MASS = { m: 64, w: 54 }

/** The appearance comes from the id alone, so nobody's likeness is reproduced. */
export function toAthlete(real: RealAthlete): Athlete {
  const r = makeRng(hashSeed('real', real.id)), men = real.gender === 'm', { jump, xc, style } = real.game
  const mean = Math.round((jump + xc) / 2)
  const skill = (key: string) => (key === 'consistency' || key === 'mental' ? mean : JUMP_SKILLS.has(key) ? jump : xc) + r.int(-1, 1)
  const skills = Object.fromEntries(SKILL_KEYS.map((key) => [key, Math.min(97, skill(key))])) as unknown as Athlete['skills']
  const japan = real.nation === 'JPN'
  return {
    id: real.id, first: real.first, last: real.last, nation: real.nation, gender: real.gender, club: real.club,
    birthYear: birthYearOf(real), massKg: men ? NEUTRAL_MASS.m : NEUTRAL_MASS.w, skills, potential: Math.min(97, mean + 2), style,
    look: { face: r.int(0, 4), skin: japan ? 3 : r.int(0, 3), hair: r.int(0, 9), hairColor: japan ? 4 : r.int(0, 6), build: r.next() * 0.8, height: men ? r.range(0.97, 1.05) : r.range(0.92, 1) },
  }
}

export const activeField = (): Athlete[] => REAL_ATHLETES.filter(isActive).map(toAthlete)
export const legends = (): Athlete[] => REAL_ATHLETES.filter((a) => !isActive(a)).map(toAthlete)
