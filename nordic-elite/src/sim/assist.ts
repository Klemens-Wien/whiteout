import type { PushScheme } from './stroke.ts'

/** Everything the simulation needs to know about how a player controls the athlete. */
export interface PlayerControl {
  balance: number        // 0..1, damps errors in ski jumping
  corner: number         // 0..1, holds the line in bends
  rhythm?: number        // 0..1, tolerance for irregular strokes
  carry?: number         // strokes the athlete continues alone
  scheme?: PushScheme
}
