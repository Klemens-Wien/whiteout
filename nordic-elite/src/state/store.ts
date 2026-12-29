import { create } from 'zustand'
import { makeRoster } from '../data/roster.ts'
import type { Athlete } from '../sim/athlete.ts'
import type { Competition, JumpRow } from '../sim/competition.ts'
import type { SeasonEvent } from '../sim/season.ts'
import { allBoards, betterThan, parseBoard, type BoardInfo } from '../sim/trial.ts'
import type { JumpReview } from '../sim/coach.ts'
import type { JumpScore } from '../sim/judge.ts'
import { loadSave, persistent, writeSave, type JumpNote, type LocalScore, type Save, type Settings, type Stats } from './save.ts'

export type Screen = 'home' | 'quick' | 'comps' | 'series' | 'training' | 'athletes' | 'ranks' | 'stats' | 'settings' | 'career' | 'create' | 'event' | 'play' | 'help' | 'room' | 'tutorial' | 'modes' | 'venues' | 'controls'
export type SessionCtx = { kind: 'quick' } | { kind: 'series'; slot: 'series' | 'cup' } | { kind: 'career'; event: SeasonEvent } | { kind: 'trial'; live?: boolean; board: BoardInfo; rival: { name: string; value: number; tape: string } | null } | { kind: 'practice' } | { kind: 'lesson'; id: string }
export type Phase = 'brief' | 'jump' | 'card' | 'board' | 'race' | 'raceboard' | 'podium' | 'watch' | 'trialcard'
/** A running training. `round` picks the gusts, `log` holds the jumps since the start of the unit. */
export interface Drill { kind: 'jump' | 'race'; athlete: Athlete; back: [Screen, string]; round: number; log: JumpNote[]; jump: { score: JumpScore; review: JumpReview } | null; run: DrillRun | null }
export interface DrillRun { time: number; splits: number[]; best: { time: number; splits: number[] } | null; par: number; perfect: number; pushes: number; top: number; mean: number; left: number; name: string }
export interface Session { comp: Competition | null; drill?: Drill; ctx: SessionCtx; phase: Phase; row: JumpRow | null; order: number; note?: string; trial?: { value: number; best: number | null; distance?: number; tape: string; rank: number; rivalBeaten: boolean | null } }
export interface State {
  save: Save; screen: Screen; tab: string; session: Session | null; loading: { f: number; text: string; venue?: string; beside?: boolean } | null; toast: string | null; paused: boolean; ready: boolean; stored: boolean; v: number; error: string | null
  go: (s: Screen, tab?: string) => void
  patch: (f: (s: Save) => Partial<Save>) => void
  set: (p: Partial<State>) => void
  setting: (p: Partial<Settings>) => void
  bump: () => void
  say: (t: string) => void
}
let toastT = 0, saveT = 0
const persist = () => { clearTimeout(saveT); saveT = window.setTimeout(() => { useGame.setState({ stored: writeSave(useGame.getState().save) }) }, 150) }
export const useGame = create<State>()((set, get) => ({
  save: loadSave(), screen: 'home', tab: '', session: null, loading: null, toast: null, paused: false, ready: false, stored: persistent, v: 0, error: null,
  go: (screen, tab = '') => set({ screen, tab }),
  patch: (f) => { set({ save: { ...get().save, ...f(get().save) } }); persist() },
  set: (p) => set(p),
  setting: (p) => { set({ save: { ...get().save, settings: { ...get().save.settings, ...p } } }); persist() },
  bump: () => set({ v: get().v + 1 }),
  say: (toast) => { set({ toast }); clearTimeout(toastT); toastT = window.setTimeout(() => set({ toast: null }), 3200) },
}))
if (typeof window !== 'undefined') window.addEventListener('pagehide', () => { writeSave(useGame.getState().save) })
export const game = () => useGame.getState()
const rosters = new Map<string, Athlete[]>()
/** World field outside the career. Series that were started before the real athletes joined keep their invented field. */
export function roster(real = true): Athlete[] {
  const { rosterSeed, year } = game().save, key = `${rosterSeed}-${year}-${real}`
  let field = rosters.get(key)
  if (!field) { field = makeRoster(rosterSeed, year, { real }); rosters.clear(); rosters.set(key, field) }
  return field
}
export const addStats = (d: Partial<Record<keyof Stats, number>>, max: Partial<Pick<Stats, 'longest' | 'longestHill' | 'bestTotal' | 'topSpeed'>> = {}) => game().patch((s) => { const t = { ...s.stats }; for (const [k, v] of Object.entries(d)) (t as unknown as Record<string, number>)[k]! += v as number; if ((max.longest ?? 0) > t.longest) { t.longest = max.longest!; t.longestHill = max.longestHill ?? '' } t.bestTotal = Math.max(t.bestTotal, max.bestTotal ?? 0); t.topSpeed = Math.max(t.topSpeed, max.topSpeed ?? 0); return { stats: t } })
/** Keeps the ten best local results per board and returns the rank of the new one (0 = not in the list). */
export function addScore(e: LocalScore): { rank: number; best: number | null } {
  const b = parseBoard(e.board), mine = game().save.scores.filter((s) => s.board === e.board).sort((x, y) => (betterThan(b, x.value, y.value) ? -1 : 1)), best = mine[0]?.value ?? null, rank = mine.filter((s) => !betterThan(b, e.value, s.value)).length + 1
  if (rank > 10) return { rank: 0, best }
  mine.splice(rank - 1, 0, e); const keep = mine.slice(0, 10).map((s, i) => (i < 3 ? s : { ...s, tape: '' })); game().patch((s) => ({ scores: [...s.scores.filter((q) => q.board !== e.board), ...keep] })); return { rank, best }
}
export const BOARDS = allBoards()
export const mark = (id: string) => { if (!game().save.seen.includes(id)) game().patch((s) => ({ seen: [...s.seen, id] })) }
