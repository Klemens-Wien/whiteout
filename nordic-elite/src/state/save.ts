import type { LengthId } from '../data/rules.ts'
import type { JumpCam } from '../game/JumpPlay.ts'
import type { RaceCam } from '../game/raceShots.ts'
import type { Bindings } from '../input/actions.ts'
import { LEVELS } from '../input/levels.ts'
import type { Gender } from '../sim/athlete.ts'
import type { Career } from '../sim/career.ts'
import { JUMP_PLAN, RACE_PLAN, type JumpPlan, type RacePlan } from '../sim/drill.ts'
import type { JumpFocus } from '../sim/coach.ts'
import type { PlayerControl } from '../sim/assist.ts'
import type { Skills } from '../sim/athlete.ts'
import type { Series } from '../sim/season.ts'
import type { PushScheme } from '../sim/stroke.ts'

export interface Settings {
  quality: 'auto' | 'low' | 'medium' | 'high' | 'ultra'; saver: boolean; shadows: boolean
  lefty: boolean; btnScale: number; btnAlpha: number; stick: 'float' | 'fixed'; sens: number; gestures: boolean; vibrate: boolean; layout: Record<string, [number, number]>
  camJump: JumpCam; camRace: RaceCam
  master: number; music: number; sfx: number; crowd: number; speaker: boolean
  scheme: PushScheme; latch: boolean; takeoff: 'release' | 'tap'; rhythm: number; carry: number; autoTuck: boolean; autoBrake: boolean; autoJump: boolean; autoLand: boolean; holdLanding: boolean
  keys: Partial<Bindings<string>>; pad: Partial<Bindings<number>>; padSens: number; padDead: number; lookSens: number; lag: number
  balance: number; corner: number; level: number; length: LengthId; tips: boolean; server: string; field: number
}
export const DEFAULTS: Settings = { quality: 'auto', saver: false, shadows: true, lefty: false, btnScale: 1, btnAlpha: 0.8, stick: 'float', sens: 1, gestures: true, vibrate: true, layout: {}, camJump: 'chase', camRace: 'chase', master: 0.9, music: 0.5, sfx: 0.9, crowd: 0.7, speaker: true, ...LEVELS.standard, latch: true, keys: {}, pad: {}, padSens: 1, padDead: 0.12, lookSens: 1, lag: 0, level: 0, length: 'short', tips: true, server: '', field: 30 }
export interface LocalScore { board: string; value: number; name: string; date: string; tape: string; distance?: number }
export interface Stats { jumps: number; metres: number; falls: number; telemarks: number; longest: number; longestHill: string; bestTotal: number; races: number; km: number; events: number; wins: number; podiums: number; perfect: number; overtakes: number; topSpeed: number }
export const ZERO: Stats = { jumps: 0, metres: 0, falls: 0, telemarks: 0, longest: 0, longestHill: '', bestTotal: 0, races: 0, km: 0, events: 0, wins: 0, podiums: 0, perfect: 0, overtakes: 0, topSpeed: 0 }
export interface HillRecord { distance: number; name: string; nation: string; year: string }
/** One training jump. `lost`: metres to the coach in in-run, take-off, flight and landing. */
export interface JumpNote { venue: string; hill: number; who: string; name: string; focus: JumpFocus; gate: number; wind: number; distance: number; points: number; timing: number; lost: [number, number, number, number]; telemark: boolean; crashed: boolean; at: string }
export interface RunNote { key: string; venue: string; part: string; who: string; name: string; time: number; tired: boolean; at: string }
/** Best run over one part of a loop, stored as inputs together with the skier who made them. */
export interface GhostRun { key: string; time: number; splits: number[]; tape: string; skills: Skills; massKg: number; control: PlayerControl }
export interface TrainingSave { jump: JumpPlan; race: RacePlan; jumps: JumpNote[]; runs: RunNote[]; ghosts: GhostRun[] }
export interface Save {
  v: 1; profile: { name: string; id: string; token: string; nation: string }; settings: Settings; career: Career | null; series: Series | null; cup: Series | null
  scores: LocalScore[]; hillRecords: Record<string, HillRecord>; stats: Stats; quick: { athlete: string; gender: Gender }; seen: string[]; year: number; rosterSeed: number; trophies: { name: string; date: string; rank: number }[]; training: TrainingSave
}
export const freshSave = (): Save => ({ v: 1, profile: { name: '', id: '', token: '', nation: 'AUT' }, settings: { ...DEFAULTS }, career: null, series: null, cup: null, scores: [], hillRecords: {}, stats: { ...ZERO }, quick: { athlete: '', gender: 'm' }, seen: [], year: 2026, rosterSeed: 1, trophies: [], training: { jump: { ...JUMP_PLAN }, race: { ...RACE_PLAN }, jumps: [], runs: [], ghosts: [] } })

const KEY = 'nordic-elite.save', BACKUP = 'nordic-elite.backup'
export interface Store { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }
const memory = new Map<string, string>()
const mem: Store = { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => { memory.set(k, v) }, removeItem: (k) => { memory.delete(k) } }
/** localStorage can be blocked (private mode, embedded frames). Then the game runs from memory and says so. */
export const persistent = (() => { try { const k = '__ne'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return true } catch { return false } })()
const store = (): Store => (persistent ? localStorage : mem)

/** Accepts older or partly damaged data: unknown fields are dropped, missing ones filled with defaults. */
/** Saves from before the four race buttons keep their help values but move to the new way of pushing. */
function upgradeControls(s: Settings, known: boolean): Settings {
  return known || s.scheme !== 'stroke' ? s : { ...s, scheme: 'poles', layout: {} }
}
export function migrate(raw: unknown): Save | null {
  if (!raw || typeof raw !== 'object') return null; const r = raw as Partial<Save>, f = freshSave(); if (r.v !== 1) return null
  const obj = <T extends object>(d: T, q: unknown): T => { const o = { ...d }; if (q && typeof q === 'object') for (const k of Object.keys(d) as (keyof T)[]) { const v = (q as T)[k]; if (v !== undefined && typeof v === typeof d[k]) o[k] = v } return o }
  const ser = (q: Series | null | undefined) => (q && Array.isArray(q.events) && typeof q.index === 'number' ? q : null)
  const list = <T,>(q: T[] | undefined): T[] => (Array.isArray(q) ? q : []), t = r.training, training = { jump: obj(f.training.jump, t?.jump), race: obj(f.training.race, t?.race), jumps: list(t?.jumps), runs: list(t?.runs), ghosts: list(t?.ghosts) }
  const career = r.career && r.career.v === 1 && r.career.athlete && Array.isArray(r.career.roster) && Array.isArray(r.career.events) ? r.career : null
  return { ...f, profile: obj(f.profile, r.profile), settings: upgradeControls(obj(f.settings, r.settings), !!r.settings && 'latch' in r.settings), stats: obj(f.stats, r.stats), quick: obj(f.quick, r.quick), career, series: ser(r.series), cup: ser(r.cup), scores: Array.isArray(r.scores) ? r.scores.filter((s) => s && typeof s.value === 'number' && typeof s.board === 'string') : [], hillRecords: r.hillRecords && typeof r.hillRecords === 'object' ? r.hillRecords : {}, seen: Array.isArray(r.seen) ? r.seen : [], trophies: Array.isArray(r.trophies) ? r.trophies : [], year: r.year ?? f.year, rosterSeed: r.rosterSeed ?? f.rosterSeed, training }
}
const read = (k: string): Save | null => { try { const s = store().getItem(k); return s ? migrate(JSON.parse(s)) : null } catch { return null } }
export const loadSave = (): Save => read(KEY) ?? read(BACKUP) ?? freshSave()
let last = 0
export function writeSave(s: Save): boolean {
  const st = store(), text = JSON.stringify(s)
  try { const old = st.getItem(KEY); if (old && Date.now() - last > 60000) { last = Date.now(); st.setItem(BACKUP, old) } st.setItem(KEY, text); return persistent } catch { try { st.removeItem(BACKUP); st.setItem(KEY, text); return persistent } catch { return false } }
}
export function wipeSave() { try { store().removeItem(KEY); store().removeItem(BACKUP) } catch { /* nothing stored */ } }
const b64 = (u: Uint8Array) => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s) }
const pipe = async (u: Uint8Array, t: CompressionStream | DecompressionStream) => new Uint8Array(await new Response(new Blob([u as BlobPart]).stream().pipeThrough(t as unknown as ReadableWritablePair<Uint8Array, Uint8Array>)).arrayBuffer())
/** Save as text, to move it to another device. */
export const exportSave = async (s: Save) => 'NES1.' + b64(await pipe(new TextEncoder().encode(JSON.stringify({ ...s, profile: { ...s.profile, token: '' } })), new CompressionStream('gzip')))
export async function importSave(code: string): Promise<Save> {
  const c = code.trim(); if (!c.startsWith('NES1.')) throw new Error('Das ist kein Spielstand-Code.')
  let raw: unknown; try { raw = JSON.parse(new TextDecoder().decode(await pipe(Uint8Array.from(atob(c.slice(5)), (q) => q.charCodeAt(0)), new DecompressionStream('gzip')))) } catch { throw new Error('Der Code ist unvollständig oder beschädigt.') }
  const s = migrate(raw); if (!s) throw new Error('Der Spielstand passt nicht zu dieser Version.'); return s
}
