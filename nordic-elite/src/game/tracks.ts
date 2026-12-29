import type { AthleteModel } from '../render/athlete/AthleteModel.ts'
import type { SidePose } from '../render/athlete/pose.ts'
import type { SnowMarks } from '../render/world/marks.ts'

export interface Going { width: number; depth: number }
const CROSS: Record<string, Going> = { packed: { width: 0.046, depth: 0.55 }, cold: { width: 0.046, depth: 0.62 }, wet: { width: 0.05, depth: 0.75 }, fresh: { width: 0.062, depth: 0.95 } }
const BASKET = 0.05, JUMPING = 0.115, LIFTED = 0.02, JUMPED = 3
/** How deep a cross-country ski sinks into this snow. */
export const skiing = (snow: string): Going => CROSS[snow] ?? CROSS.packed!
export const landing = (snow: string): Going => ({ width: JUMPING, depth: Math.min(1, skiing(snow).depth * 1.15) })

interface Foot { x: number; z: number; down: boolean; pole: boolean }
/** The line that one athlete leaves behind: both skis while they touch the snow, a prick for every pole plant. */
export class Trail {
  private feet: [Foot, Foot] = [{ x: 0, z: 0, down: false, pole: true }, { x: 0, z: 0, down: false, pole: true }]
  leave(marks: SnowMarks, model: AthleteModel, going: Going) {
    const { x, z } = model.position, turn = model.rotation.y, pose = model.shown, cos = Math.cos(turn), sin = Math.sin(turn), size = model.scale.x
    ;[pose.L, pose.R].forEach((side, i) => {
      const s = i ? -size : size, foot = this.feet[i]!, at = (across: number, along: number) => [x + cos * across * s + sin * along * size, z - sin * across * s + cos * along * size] as const, [fx, fz] = at(side.fx, side.fz), down = side.fy < LIFTED
      if (down && foot.down) this.slide(marks, foot, { x: fx, z: fz, ski: turn + (i ? -side.ky : side.ky) }, going)
      foot.x = fx; foot.z = fz; foot.down = down; this.plant(marks, foot, side, at(side.tx, side.tz))
    })
  }
  private slide(marks: SnowMarks, from: Foot, to: { x: number; z: number; ski: number }, { width, depth }: Going) {
    const dx = to.x - from.x, dz = to.z - from.z, way = Math.hypot(dx, dz); if (way > JUMPED || way < 0.004) return
    const slip = Math.abs(Math.sin(Math.atan2(dx, dz) - to.ski)); marks.groove(from.x, from.z, to.x, to.z, { width: width + Math.max(0, slip - 0.12) * 1.1, depth: depth * (1 - 0.55 * slip) })
  }
  private plant(marks: SnowMarks, foot: Foot, side: SidePose, [x, z]: readonly [number, number]) {
    const down = side.ty < LIFTED; if (down && !foot.pole) marks.prick(x, z, { width: BASKET, depth: 0.9 }); foot.pole = down
  }
}
