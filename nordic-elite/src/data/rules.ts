/** Competition rules as data. Sources and open points are listed in docs/RULES.md. Everything here can be changed without touching code. */
export type FormatId = 'gundersen' | 'gundersen2' | 'compact' | 'mass' | 'elimination' | 'prolog' | 'team' | 'teamsprint' | 'mixed' | 'jumping' | 'skiing'
export type LengthId = 'short' | 'half' | 'full'
export interface RaceDef { label: string; course: 0 | 1; start: 'pursuit' | 'mass' | 'interval' | 'order'; official: number; laps: Record<LengthId, number>; legs?: Record<LengthId, number[]>; advance?: number }
export interface FormatDef {
  id: FormatId; name: string; short: string; blurb: string
  team: number                     // 1 = individual
  genders?: ('m' | 'w')[]          // fixed line-up of mixed teams
  jumps: number                    // jumps per athlete
  first: 'jump' | 'race'
  secPerPoint: number
  style: boolean
  races: { m: RaceDef[]; w: RaceDef[] }
  compact?: boolean
  cut?: number                     // starters that reach the second round of a pure jumping event
  field: number
}
const same = <T,>(v: T) => ({ m: v, w: v })
const L = (short: number, half: number, full: number): Record<LengthId, number> => ({ short, half, full })
export const FORMATS: Record<FormatId, FormatDef> = {
  gundersen: { id: 'gundersen', name: 'Gundersen', short: 'Einzel', team: 1, jumps: 1, first: 'jump', secPerPoint: 4, style: true, field: 40, blurb: 'Ein Sprung, danach Verfolgungsrennen. 1 Punkt = 4 Sekunden.',
    races: { m: [{ label: '10 km Verfolgung', course: 0, start: 'pursuit', official: 10000, laps: L(1, 2, 4) }], w: [{ label: '5 km Verfolgung', course: 0, start: 'pursuit', official: 5000, laps: L(1, 1, 2) }] } },
  gundersen2: { id: 'gundersen2', name: 'Gundersen, zwei Sprünge', short: 'Zwei Sprünge', team: 1, jumps: 2, first: 'jump', secPerPoint: 4, style: true, field: 30, blurb: 'Zwei Sprünge zählen, dann die Verfolgung.',
    races: { m: [{ label: '10 km Verfolgung', course: 0, start: 'pursuit', official: 10000, laps: L(1, 2, 4) }], w: [{ label: '5 km Verfolgung', course: 0, start: 'pursuit', official: 5000, laps: L(1, 1, 2) }] } },
  compact: { id: 'compact', name: 'Compact', short: 'Compact', team: 1, jumps: 1, first: 'jump', secPerPoint: 0, compact: true, style: true, field: 40, blurb: 'Feste Zeitabstände nach Sprungrang. Das Rennen bleibt eng.',
    races: { m: [{ label: '7,5 km Verfolgung', course: 0, start: 'pursuit', official: 7500, laps: L(1, 2, 3) }], w: [{ label: '5 km Verfolgung', course: 0, start: 'pursuit', official: 5000, laps: L(1, 1, 2) }] } },
  mass: { id: 'mass', name: 'Massenstart', short: 'Massenstart', team: 1, jumps: 1, first: 'race', secPerPoint: 4, style: true, field: 36, blurb: 'Zuerst das Rennen, der Sprung entscheidet.',
    races: { m: [{ label: '10 km Massenstart', course: 0, start: 'mass', official: 10000, laps: L(1, 2, 4) }], w: [{ label: '5 km Massenstart', course: 0, start: 'mass', official: 5000, laps: L(1, 1, 2) }] } },
  prolog: { id: 'prolog', name: 'Prolog', short: 'Prolog', team: 1, jumps: 1, first: 'race', secPerPoint: 4, style: true, field: 36, blurb: '3 km gegen die Uhr, Start alle 15 Sekunden. Dann ein Sprung.',
    races: same([{ label: '3 km Einzelstart', course: 1, start: 'interval', official: 3000, laps: L(2, 3, 4) }]) },
  elimination: { id: 'elimination', name: 'Elimination', short: 'Elimination', team: 1, jumps: 1, first: 'jump', secPerPoint: 4, style: false, field: 30, blurb: '30 starten, 20 kommen weiter, 10 laufen um den Sieg. Keine Haltungsnoten.',
    races: same([{ label: 'Runde 1', course: 1, start: 'pursuit', official: 1500, laps: L(2, 2, 2), advance: 20 }, { label: 'Runde 2', course: 1, start: 'order', official: 1500, laps: L(2, 2, 2), advance: 10 }, { label: 'Finale', course: 1, start: 'order', official: 1500, laps: L(2, 2, 2) }]) },
  team: { id: 'team', name: 'Team', short: 'Team 4 x 5 km', team: 4, jumps: 1, first: 'jump', secPerPoint: 1.33, style: true, field: 12, blurb: 'Vier springen, vier laufen. 1 Punkt = 1,33 Sekunden.',
    races: { m: [{ label: 'Staffel 4 x 5 km', course: 0, start: 'pursuit', official: 20000, laps: L(0, 0, 0), legs: { short: [750, 750, 750, 750], half: [2500, 2500, 2500, 2500], full: [5000, 5000, 5000, 5000] } }], w: [{ label: 'Staffel 4 x 2,5 km', course: 0, start: 'pursuit', official: 10000, laps: L(0, 0, 0), legs: { short: [750, 750, 750, 750], half: [2500, 2500, 2500, 2500], full: [2500, 2500, 2500, 2500] } }] } },
  teamsprint: { id: 'teamsprint', name: 'Team Sprint', short: 'Team Sprint', team: 2, jumps: 1, first: 'jump', secPerPoint: 1.33, style: true, field: 14, blurb: 'Zwei Athleten wechseln sich in der Loipe ab.',
    races: same([{ label: 'Team Sprint', course: 1, start: 'pursuit', official: 15000, laps: L(0, 0, 0), legs: { short: Array(4).fill(750) as number[], half: Array(6).fill(750) as number[], full: Array(10).fill(1500) as number[] } }]) },
  mixed: { id: 'mixed', name: 'Mixed Team', short: 'Mixed Team', team: 4, genders: ['m', 'w', 'w', 'm'], jumps: 1, first: 'jump', secPerPoint: 1.33, style: true, field: 12, blurb: 'Zwei Frauen, zwei Männer, eine Staffel.',
    races: same([{ label: 'Mixed-Staffel', course: 0, start: 'pursuit', official: 15000, laps: L(0, 0, 0), legs: { short: [750, 750, 750, 750], half: [2500, 2500, 2500, 2500], full: [5000, 2500, 2500, 5000] } }]) },
  jumping: { id: 'jumping', name: 'Skispringen', short: 'Springen', team: 1, jumps: 2, first: 'jump', secPerPoint: 1, style: true, field: 40, cut: 30, blurb: 'Nur die Schanze: zwei Durchgänge, die besten 30 springen noch einmal.', races: { m: [], w: [] } },
  skiing: { id: 'skiing', name: 'Langlauf', short: 'Langlauf', team: 1, jumps: 0, first: 'race', secPerPoint: 0, style: false, field: 40, blurb: 'Nur die Loipe: alle starten gemeinsam, wer zuerst im Ziel ist, gewinnt.',
    races: { m: [{ label: '10 km Massenstart', course: 0, start: 'mass', official: 10000, laps: L(1, 2, 4) }], w: [{ label: '5 km Massenstart', course: 0, start: 'mass', official: 5000, laps: L(1, 1, 2) }] } },
}
/** Formats of the sport itself; the other two leave out one half and exist only outside the World Cup. */
export const isCombined = (f: FormatDef) => f.jumps > 0 && f.races.m.length > 0
/** A jumping event on a flying hill goes by the name of ski flying. */
export const formatName = (f: FormatDef, flying: boolean) => (f.id === 'jumping' && flying ? 'Skifliegen' : f.name)
/** Compact start gaps in seconds by jump rank. Published: ranks 1-5, 34-37. The ranks between are interpolated. */
export const COMPACT_GAPS: number[] = (() => {
  const known: [number, number][] = [[1, 0], [2, 6], [3, 12], [4, 17], [5, 22], [34, 85], [36, 85], [37, 90]], out: number[] = []
  for (let r = 1; r <= 60; r++) { if (r >= 37) { out.push(90); continue } let i = 1; while (known[i]![0] < r) i++; const [r0, g0] = known[i - 1]!, [r1, g1] = known[i]!, t = (r - r0) / Math.max(1, r1 - r0); out.push(Math.round(g0 + (g1 - g0) * (r < 34 && r > 5 ? 1 - (1 - t) ** 1.25 : t))) }
  return out
})()
export const WC_POINTS = [100, 90, 80, 70, 60, 55, 52, 49, 46, 43, 40, 38, 36, 34, 32, 30, 28, 26, 24, 22, 20, 19, 18, 17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]
/** Team events feed the nations cup only. */
export const TEAM_POINTS = [400, 350, 300, 250, 200, 150, 125, 100, 75, 50, 40, 30]
export const pointsFor = (rank: number, team = false) => (team ? TEAM_POINTS : WC_POINTS)[rank - 1] ?? 0
export const ELIM_DEDUCT = { noTelemark: 5, fall: 10 }   // metres
export const RACE_POINTS_PER_MIN = 15
