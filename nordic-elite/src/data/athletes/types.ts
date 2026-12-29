import type { Gender, RaceStyle } from '../../sim/athlete.ts'

export type AthleteStatus = 'active' | 'former'

/** Published career numbers. A missing field means: no source found, never zero. */
export interface CareerStats {
  starts?: number
  podiums?: number
  wins?: number
  overallTitles?: number
  olympicMedals?: number
  asOf: string
}

/** Published overall World Cup rank. */
export interface WorldCupRank { season: string; rank: number }

export interface RealAthlete {
  id: string
  first: string
  last: string
  nation: string
  gender: Gender
  status: AthleteStatus
  /** ISO date or year, only when a source states it. */
  born?: string
  place?: string
  club?: string
  /** Internal value for ageing in the career mode when no source states the birth date. Never shown as a fact. */
  assumedBirthYear?: number
  worldCup?: WorldCupRank
  stats?: CareerStats
  season?: string
  achievements: string[]
  sources: string[]
  /** Game strength, estimated for this game. Not an official value. */
  game: { jump: number; xc: number; style: RaceStyle }
}

export const WIKI = 'https://en.wikipedia.org/wiki/'
export const OLYMPEDIA = 'https://www.olympedia.org/athletes/'
export const FIS_NEWS = 'https://www.fis-ski.com/nordic-combined/news/'
export const OLYMPICS_2026 = 'https://www.olympedia.org/editions/72/sports/NCB'
export const TEAM_SPRINT_2026 = 'https://www.olympics.com/en/news/winter-olympics-2026-jens-luras-oftebro-claims-third-gold-of-games-in-nordic-combined-alongside-andreas-skoglund-in-men-s-team-sprint'
export const SEASON_2425 = `${WIKI}2024%E2%80%9325_FIS_Nordic_Combined_World_Cup`
/** Result list of the first Nordic Combined ski flying, 27 February 2026. */
export const KULM_2026 = 'https://www.xc-ski.de/events/nordische-kombination-weltcup/nordische-kombination-weltcup-ergebnisse/ergebnis-nordische-kombination-weltcup-kulm-aut-flugschanze-hs235-75km-kompakt-herren/'
export const SEASON_2526 = `${WIKI}2025%E2%80%9326_FIS_Nordic_Combined_World_Cup`
