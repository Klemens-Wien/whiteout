import type { PlayerControl } from '../sim/assist.ts'
import type { PushScheme } from '../sim/stroke.ts'
import type { JumpIntentOptions } from './jumpIntent.ts'
import type { RaceIntentOptions } from './raceIntent.ts'

export interface ControlSetup {
  scheme: PushScheme; takeoff: 'release' | 'tap'
  balance: number; corner: number; rhythm: number; carry: number
  autoTuck: boolean; autoBrake: boolean; autoJump: boolean; autoLand: boolean; holdLanding: boolean
}
export type ControlLevel = 'easy' | 'standard' | 'pro'

/** Values measured with tools/control-lab.ts, results in docs/CONTROLS.md. */
export const LEVELS: Record<ControlLevel, ControlSetup> = {
  easy: { scheme: 'stroke', takeoff: 'tap', balance: 0.85, corner: 0.9, rhythm: 1, carry: 3, autoTuck: true, autoBrake: true, autoJump: true, autoLand: true, holdLanding: false },
  standard: { scheme: 'stroke', takeoff: 'release', balance: 0.45, corner: 0.55, rhythm: 0.4, carry: 0, autoTuck: false, autoBrake: false, autoJump: false, autoLand: false, holdLanding: false },
  pro: { scheme: 'stroke', takeoff: 'release', balance: 0, corner: 0, rhythm: 0, carry: 0, autoTuck: false, autoBrake: false, autoJump: false, autoLand: false, holdLanding: true },
}
export const LEVEL_NAME: Record<ControlLevel, string> = { easy: 'Einfach', standard: 'Standard', pro: 'Profi' }

/** The level whose values are all in place, or null after single values were changed. */
export function levelOf(current: ControlSetup): ControlLevel | null {
  const fits = (level: ControlLevel) => (Object.keys(LEVELS[level]) as (keyof ControlSetup)[]).every((key) => LEVELS[level][key] === current[key])
  return (Object.keys(LEVELS) as ControlLevel[]).find(fits) ?? null
}
export const playerControl = (s: ControlSetup): PlayerControl => ({ balance: s.balance, corner: s.corner, rhythm: s.rhythm, carry: s.carry, scheme: s.scheme })
export const raceOptions = (s: ControlSetup): RaceIntentOptions => ({ autoTuck: s.autoTuck, autoBrake: s.autoBrake })
export const jumpOptions = (s: ControlSetup): JumpIntentOptions => ({ takeoff: s.takeoff, autoJump: s.autoJump, autoLand: s.autoLand, holdLanding: s.holdLanding })
