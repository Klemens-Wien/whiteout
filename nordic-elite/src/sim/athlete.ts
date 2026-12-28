import { clamp, lerp } from './math.ts'

export type Gender = 'm' | 'w'

/** The ten athlete values (1..99). Every one of them feeds at least one term of the simulation. */
export interface Skills {
  jumpPower: number      // Sprungkraft       -> take-off impulse
  jumpTech: number       // Sprungtechnik     -> timing tolerance, in-run drag, V opening
  flight: number         // Flugstabilität    -> lift efficiency, gust response
  landing: number        // Landung           -> landing impulse, telemark window
  xcSpeed: number        // Langlauftempo     -> critical power
  endurance: number      // Ausdauer          -> power decay, recovery, reserve size
  sprint: number         // Sprint            -> peak power, anaerobic reserve
  xcTech: number         // Technik           -> stroke efficiency, cornering grip
  consistency: number    // Konstanz          -> spread of the daily form and of single errors
  mental: number         // Wettkampfstärke   -> pressure at big events
}
export const SKILL_KEYS: (keyof Skills)[] = ['jumpPower', 'jumpTech', 'flight', 'landing', 'xcSpeed', 'endurance', 'sprint', 'xcTech', 'consistency', 'mental']
export const JUMP_KEYS: (keyof Skills)[] = ['jumpPower', 'jumpTech', 'flight', 'landing']
export const XC_KEYS: (keyof Skills)[] = ['xcSpeed', 'endurance', 'sprint', 'xcTech']
export const SKILL_LABEL: Record<keyof Skills, string> = {
  jumpPower: 'Sprungkraft', jumpTech: 'Sprungtechnik', flight: 'Flugstabilität', landing: 'Landung',
  xcSpeed: 'Langlauftempo', endurance: 'Ausdauer', sprint: 'Sprint', xcTech: 'Technik',
  consistency: 'Konstanz', mental: 'Wettkampfstärke',
}

export type RaceStyle = 'front' | 'pack' | 'closer' | 'climber'
export interface Look { face: number; skin: number; hair: number; hairColor: number; build: number; height: number }

export interface Athlete {
  id: string
  first: string
  last: string
  nation: string
  gender: Gender
  birthYear: number
  massKg: number
  skills: Skills
  potential: number       // 40..99: ceiling of the long-term development
  style: RaceStyle
  look: Look
  club?: string
}

/** Condition of an athlete on competition day. Neutral = 1.0 multiplier. */
export interface DayForm { jump: number; xc: number }

const avg = (s: Skills, keys: (keyof Skills)[]) => keys.reduce((n, k) => n + s[k], 0) / keys.length
export const jumpRating = (s: Skills) => 0.34 * s.jumpPower + 0.26 * s.jumpTech + 0.28 * s.flight + 0.12 * s.landing
export const xcRating = (s: Skills) => 0.46 * s.xcSpeed + 0.24 * s.endurance + 0.14 * s.sprint + 0.16 * s.xcTech
export const overall = (s: Skills) => Math.round(0.46 * jumpRating(s) + 0.46 * xcRating(s) + 0.08 * avg(s, ['consistency', 'mental']))
/** Map a skill (1..99) to a physical range. */
export const sk = (v: number, lo: number, hi: number) => lerp(lo, hi, clamp(v, 0, 100) / 100)
export const fullName = (a: { first: string; last: string }) => `${a.first} ${a.last}`
