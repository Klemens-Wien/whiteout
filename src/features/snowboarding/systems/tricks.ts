import type { InputState, RiderState, RideEvent } from './types'

const TURN = Math.PI * 2
const GRABS = ['Indy', 'Melon', 'Tailgrab']
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

export function emitRideEvent(rider: RiderState, kind: RideEvent['kind'], text: string, points = 0) {
  rider.lastEvent = { id: rider.lastEvent.id + 1, kind, text, points }
}

export function resetAirTricks(rider: RiderState) {
  rider.spin = 0
  rider.flip = 0
  rider.grab = 0
  rider.cork = 0
  rider.airTime = 0
  rider.airSpins = 0
  rider.airFlips = 0
  rider.grabs = 0
  rider.pending = 0
  rider.trickText = ''
}

function alignAngle(angle: number, increment: number, rate: number, dt: number) {
  const target = Math.round(angle / increment) * increment
  return angle + clamp(target - angle, -rate * dt, rate * dt)
}

function collectTrick(rider: RiderState, name: string, points: number) {
  rider.pending += points
  rider.trickText = rider.trickText ? `${rider.trickText} + ${name}` : name
  emitRideEvent(rider, 'trick', name, points)
}

function collectRotations(rider: RiderState) {
  const spins = Math.floor((Math.abs(rider.spin) + 0.025) / Math.PI)
  const flips = Math.floor((Math.abs(rider.flip) + 0.025) / TURN)
  if (spins > rider.airSpins) {
    const difference = spins - rider.airSpins
    rider.airSpins = spins
    collectTrick(rider, `${spins * 180}°`, 220 * difference)
  }
  if (flips > rider.airFlips) {
    const difference = flips - rider.airFlips
    rider.airFlips = flips
    collectTrick(rider, `${flips > 1 ? `${flips}× ` : ''}${rider.flip > 0 ? 'Frontflip' : 'Backflip'}`, 600 * difference)
  }
}

function collectGrab(rider: RiderState, grab: number) {
  rider.grab = grab
  if (!grab || rider.airTime < 0.13) return
  const flag = 1 << (grab - 1)
  if (rider.grabs & flag) return
  rider.grabs |= flag
  collectTrick(rider, GRABS[grab - 1] ?? 'Grab', 260)
}

export function stepAirTricks(rider: RiderState, input: InputState, assist: boolean, dt: number) {
  rider.airTime += dt
  const assistedRate = assist ? 9 : 2.1
  const corking = input.cork && rider.boost > 4
  rider.spin = input.spin || corking
    ? rider.spin + (input.spin || 1) * (corking ? 7.4 : 5.8) * dt
    : alignAngle(rider.spin, Math.PI, assistedRate, dt)
  rider.flip = input.flip || corking
    ? rider.flip + (input.flip || 1) * (corking ? 5.7 : 4.9) * dt
    : alignAngle(rider.flip, TURN, assistedRate, dt)
  if (corking) {
    rider.cork += dt
    rider.boost = Math.max(0, rider.boost - 7 * dt)
    if (rider.cork >= 0.6 && rider.cork - dt < 0.6) collectTrick(rider, 'Cork', 900)
  }
  collectRotations(rider)
  collectGrab(rider, input.grab)
}

export function isLandingAligned(rider: RiderState, assist: boolean) {
  const flipError = Math.abs(rider.flip - Math.round(rider.flip / TURN) * TURN)
  const spinError = Math.abs(rider.spin - Math.round(rider.spin / Math.PI) * Math.PI)
  return flipError < (assist ? 1.2 : 0.55) && spinError < (assist ? 1.38 : 0.65)
}

export function bankLanding(rider: RiderState, rail = false) {
  const earned = Math.round((rider.pending + (rail ? 100 : rider.airTime > 0.35 ? 100 : 0)) * rider.multiplier)
  if (earned > 0) {
    rider.score += earned
    rider.bestCombo = Math.max(rider.bestCombo, earned)
    rider.totalTricks += rider.airSpins + rider.airFlips + (rider.grabs & 1 ? 1 : 0) + (rider.grabs & 2 ? 1 : 0) + (rider.grabs & 4 ? 1 : 0) + (rail ? 1 : 0)
    rider.multiplier = Math.min(8, rider.multiplier + 1)
    rider.comboTimer = 7
    rider.boost = Math.min(100, rider.boost + 12 + earned / 80)
  }
  rider.trickText = rider.trickText || (rail ? 'Rail slide' : 'Clean landing')
  emitRideEvent(rider, 'land', rider.trickText, earned)
  rider.pending = 0
  rider.grab = 0
  rider.spin = 0
  rider.flip = 0
  rider.cork = 0
}
