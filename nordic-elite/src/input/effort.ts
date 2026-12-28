/** Effort of the skier: 0 easy, 1 race pace, 2 hard, 3 sprint. */
export const paceState = { level: 1 }
export const RACE_PACE = 1, HARD = 2, SPRINT = 3
/** Seconds after which a press counts as holding. */
const HOLD = 0.32

/**
 * "Beschleunigen" and "Sprint" as one switch. A tap latches the level, another tap ends it, and holding the button keeps
 * the level only while it is held. With `latching` off every press lasts as long as it is held.
 */
export class EffortSwitch {
  latching = true
  private pressed: { level: number; back: number; ends: boolean; seconds: number } | null = null

  step(held: { hard: boolean; sprint: boolean }, dt: number) {
    const level = held.sprint ? SPRINT : held.hard ? HARD : 0
    if (this.pressed && level === this.pressed.level) { this.pressed.seconds += dt; return }
    if (this.pressed) this.release()
    if (level > 0) this.press(level)
  }
  reset() { this.pressed = null; paceState.level = RACE_PACE }
  private press(level: number) {
    const ends = paceState.level === level
    this.pressed = { level, back: ends ? RACE_PACE : paceState.level, ends, seconds: 0 }
    paceState.level = level
  }
  private release() {
    const { back, ends, seconds } = this.pressed!
    if (ends || seconds >= HOLD || !this.latching) paceState.level = back
    this.pressed = null
  }
}
