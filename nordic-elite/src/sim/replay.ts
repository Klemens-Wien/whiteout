import type { JumpInput, LandMode } from './jump.ts'
import type { RaceInput } from './race.ts'
import type { PushScheme } from './stroke.ts'

/**
 * Input recordings. The simulation is deterministic, so a recording of the quantised inputs is a complete ghost:
 * replays, friends and the server re-run it instead of trusting a result.
 */
const q8 = (v: number) => Math.max(-64, Math.min(64, Math.round(v * 64)))
export const quantJump = (i: JumpInput): JumpInput => ({ x: q8(i.x) / 64, y: q8(i.y) / 64, jump: i.jump, land: i.land, high: !!i.high })
export const quantRace = (i: RaceInput): RaceInput => ({ steer: q8(i.steer) / 64, pace: Math.max(0, Math.min(1, Math.round(i.pace * 64) / 64)), push: i.push, tuck: i.tuck, brake: i.brake, edge: !!i.edge })
const LM: LandMode[] = ['none', 'telemark', 'parallel']
const packJ = (i: JumpInput) => (q8(i.x) + 64) | ((q8(i.y) + 64) << 8) | ((i.jump ? 1 : 0) << 16) | (LM.indexOf(i.land) << 17) | ((i.high ? 1 : 0) << 19)
const unpackJ = (n: number): JumpInput => ({ x: ((n & 255) - 64) / 64, y: (((n >> 8) & 255) - 64) / 64, jump: !!((n >> 16) & 1), land: LM[(n >> 17) & 3] ?? 'none', high: !!((n >> 19) & 1) })
const packR = (i: RaceInput) => (q8(i.steer) + 64) | (Math.round(i.pace * 64) << 8) | ((i.push ? 1 : 0) << 16) | ((i.tuck ? 1 : 0) << 17) | ((i.brake ? 1 : 0) << 18) | ((i.edge ? 1 : 0) << 19)
const unpackR = (n: number): RaceInput => ({ steer: ((n & 255) - 64) / 64, pace: ((n >> 8) & 255) / 64, push: !!((n >> 16) & 1), tuck: !!((n >> 17) & 1), brake: !!((n >> 18) & 1), edge: !!((n >> 19) & 1) })

/** Run length coded: [value, repeats, value, repeats, ...] in base 36. */
class Tape<T> {
  data: number[] = []; steps = 0
  private pack: (i: T) => number; private unpack: (n: number) => T
  constructor(pack: (i: T) => number, unpack: (n: number) => T) { this.pack = pack; this.unpack = unpack }
  push(i: T) { const v = this.pack(i), d = this.data; if (d.length && d[d.length - 2] === v) d[d.length - 1]!++; else d.push(v, 1); this.steps++ }
  toString() { return this.data.map((n) => n.toString(36)).join(' ') }
  load(s: string) { this.data = s ? s.split(' ').map((q) => parseInt(q, 36)) : []; if (this.data.some((n) => !Number.isFinite(n) || n < 0)) throw new Error('bad tape'); this.steps = this.data.reduce((n, v, i) => (i % 2 ? n + v : n), 0); return this }
  reader() { let i = 0, left = this.data[1] ?? 0; const last = this.data.at(-2) ?? 0; return (): T => { while (left <= 0 && i < this.data.length) { i += 2; left = this.data[i + 1] ?? 0 } left--; return this.unpack(this.data[i] ?? last) } }
}
export const jumpTape = () => new Tape<JumpInput>(packJ, unpackJ)
export const raceTape = () => new Tape<RaceInput>(packR, unpackR)
export type JumpTape = ReturnType<typeof jumpTape>
const SCHEME_MARK: Record<string, PushScheme> = { s: 'stroke', l: 'load', p: 'poles' }
/** A race tape names its push scheme in front ("s!..."). Without a mark it was recorded with the former beat scheme. */
export const markTape = (scheme: PushScheme, data: string) => { const mark = Object.keys(SCHEME_MARK).find((k) => SCHEME_MARK[k] === scheme); return mark ? `${mark}!${data}` : data }
export function splitTape(tape: string): { scheme: PushScheme; data: string } {
  const scheme = tape[1] === '!' ? SCHEME_MARK[tape[0]!] : undefined
  if (tape[1] === '!' && !scheme) throw new Error('bad tape')
  return scheme ? { scheme, data: tape.slice(2) } : { scheme: 'beat', data: tape }
}
export type RaceTape = ReturnType<typeof raceTape>
