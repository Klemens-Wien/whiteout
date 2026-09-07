import { describe, expect, it } from 'vitest'
import { advanceFixedStep, createFixedStepState } from '../../../shared/lib/simulation/fixedStep'
import { getCourse } from './courses'
import { createRider, emptyInput, stepRider, wipeout } from './simulation'
import { featuresNear, obstaclesNear, terrainHeight } from './terrain'
import type { InputState, MapId, RiderState } from './types'

const STEP = 1 / 60
const options = { map: 'alpine' as const, seed: 101, assist: true }

function runTicks(rider: RiderState, count: number, input: Partial<InputState> = {}) {
  for (let index = 0; index < count; index++) stepRider(rider, { ...emptyInput(), ...input }, options, STEP)
}

function replay(frameDurations: number[]) {
  let clock = createFixedStepState()
  let elapsed = 0
  let tick = 0
  let frame = 0
  const rider = createRider('alpine', 101)
  while (elapsed < 15000 - 1e-7) {
    const duration = Math.min(frameDurations[frame++ % frameDurations.length], 15000 - elapsed)
    elapsed += duration
    const advance = advanceFixedStep(clock, duration, { stepHz: 60, maxCatchUpSteps: 8 })
    clock = advance.state
    for (let index = 0; index < advance.steps; index++) {
      const input = { ...emptyInput(), jump: tick > 120 && tick < 155, jumpReleased: tick === 155, spin: tick > 165 && tick < 190 ? 1 : 0, grab: tick > 166 && tick < 195 ? 1 : 0 }
      stepRider(rider, input, options, STEP)
      tick += 1
    }
  }
  return { rider, tick }
}

describe('snowboard simulation', () => {
  it('replays identically at 30, 45, 60, 144 Hz and jittered rendering', () => {
    const expected = replay([1000 / 60])
    expect(expected.tick).toBe(900)
    for (const durations of [[1000 / 30], [1000 / 45], [1000 / 144], [7, 29, 11, 34, 19]]) expect(replay(durations)).toEqual(expected)
  })

  it('uses the rendered terrain function for ground contact on every map', () => {
    for (const map of ['alpine', 'bluehour', 'blackdiamond', 'infinite'] as MapId[]) {
      const seed = getCourse(map).seed
      const rider = createRider(map, seed)
      rider.x = map === 'infinite' ? 720 : 12
      stepRider(rider, emptyInput(), { map, seed, assist: true }, STEP)
      expect(rider.y).toBe(terrainHeight(rider.x, rider.z, map, seed))
      expect(rider.grounded).toBe(true)
    }
  })

  it('charges an ollie and awards no points for ground tricks', () => {
    const rider = createRider('alpine', 101)
    runTicks(rider, 40, { jump: true, spin: 1, flip: 1, grab: 2 })
    expect(rider.charge).toBe(1)
    expect(rider.score).toBe(0)
    expect(rider.pending).toBe(0)
    expect(rider.spin).toBe(0)
    runTicks(rider, 1, { jumpReleased: true })
    expect(rider.grounded).toBe(false)
    expect(rider.vy).toBeGreaterThan(13)
  })

  it('banks an airborne grab only after a clean landing', () => {
    const rider = createRider('alpine', 101)
    runTicks(rider, 30, { jump: true })
    runTicks(rider, 1, { jumpReleased: true })
    runTicks(rider, 35, { grab: 1 })
    expect(rider.pending).toBe(260)
    expect(rider.score).toBe(0)
    for (let index = 0; index < 180 && !rider.grounded; index++) runTicks(rider, 1)
    expect(rider.grounded).toBe(true)
    expect(rider.score).toBe(360)
    expect(rider.multiplier).toBe(2)
    expect(rider.pending).toBe(0)
  })

  it('launches at the physical kicker lip without a jump command', () => {
    const ramp = featuresNear(100, 'alpine', 101).find(feature => feature.kind === 'ramp')!
    const rider = createRider('alpine', 101)
    rider.z = ramp.z + ramp.length - 0.1
    rider.x = ramp.x
    rider.y = terrainHeight(rider.x, rider.z, 'alpine', 101)
    rider.speed = 30
    const lipHeight = rider.y
    runTicks(rider, 1)
    expect(rider.grounded).toBe(false)
    expect(rider.y).toBeGreaterThan(lipHeight)
    expect(rider.vy).toBeGreaterThan(18)
    expect(rider.lastFeature).toBe(ramp.id)
  })

  it('launches from the bank of a halfpipe', () => {
    const pipe = featuresNear(300, 'alpine', 101).find(feature => feature.kind === 'halfpipe')!
    const rider = createRider('alpine', 101)
    rider.x = pipe.x + pipe.width * 0.44
    rider.z = pipe.z + 35
    rider.y = terrainHeight(rider.x, rider.z, 'alpine', 101)
    rider.vx = 12
    runTicks(rider, 1, { steer: 1 })
    expect(rider.grounded).toBe(false)
    expect(rider.lastFeature).toContain(pipe.id)
  })

  it('gently returns into the halfpipe unless the rider boosts for a transfer', () => {
    const pipe = featuresNear(300, 'alpine', 101).find(feature => feature.kind === 'halfpipe')!
    const rider = createRider('alpine', 101)
    Object.assign(rider, { x: pipe.x + pipe.width * 0.44, z: pipe.z + 30, vx: 12, speed: 30 })
    rider.y = terrainHeight(rider.x, rider.z, 'alpine', 101)
    runTicks(rider, 1, { steer: 1 })
    const takeoffX = rider.x
    const transfer = { ...rider }
    runTicks(rider, 60, { steer: 1 })
    runTicks(transfer, 60, { steer: 1, boost: true })
    expect(rider.x).toBeLessThan(takeoffX - 3)
    expect(transfer.x).toBeGreaterThan(takeoffX + 6)
  })

  it('catches a rail while descending, earns a slide and jumps off', () => {
    const rail = featuresNear(160, 'alpine', 101).find(feature => feature.kind === 'rail')!
    const rider = createRider('alpine', 101)
    Object.assign(rider, { x: rail.x, z: rail.z + 5, y: terrainHeight(rail.x, rail.z + 5, 'alpine', 101) + rail.height + 0.2, vy: -2, grounded: false, airTime: 0.5 })
    runTicks(rider, 20)
    expect(rider.grind).toBeGreaterThan(0)
    expect(rider.pending).toBeGreaterThan(0)
    runTicks(rider, 1, { jumpReleased: true })
    expect(rider.grind).toBe(0)
    expect(rider.score).toBeGreaterThan(100)
    expect(rider.vy).toBeGreaterThan(0)
  })

  it('clears the entire score and chain on a collision then recovers', () => {
    const obstacle = obstaclesNear(70, 800, 'alpine', 101)[0]
    const rider = createRider('alpine', 101)
    Object.assign(rider, { x: obstacle.x, z: obstacle.z, y: terrainHeight(obstacle.x, obstacle.z, 'alpine', 101), score: 8000, pending: 600, multiplier: 5, invulnerable: 0 })
    runTicks(rider, 1)
    expect(rider.score).toBe(0)
    expect(rider.pending).toBe(0)
    expect(rider.multiplier).toBe(1)
    expect(rider.wipeouts).toBe(1)
    expect(rider.crashTimer).toBeGreaterThan(0)
    runTicks(rider, 120)
    expect(rider.crashTimer).toBe(0)
    expect(rider.invulnerable).toBeGreaterThan(0)
  })

  it('does not preserve live score through an explicit wipeout', () => {
    const rider = createRider('alpine', 101)
    Object.assign(rider, { score: 20000, pending: 4000, bestCombo: 5000 })
    wipeout(rider)
    expect(rider.score).toBe(0)
    expect(rider.pending).toBe(0)
    expect(rider.bestCombo).toBe(5000)
  })

  it('finishes finite runs and allows infinite travel far downhill and sideways', () => {
    const rider = createRider('alpine', 101)
    rider.z = 1799.9
    rider.y = terrainHeight(rider.x, rider.z, 'alpine', 101)
    runTicks(rider, 1)
    expect(rider.lastEvent.kind).toBe('finish')
    const elapsed = rider.elapsed
    runTicks(rider, 60)
    expect(rider.elapsed).toBe(elapsed)
    const endless = createRider('infinite', 777)
    endless.z = 1000000
    endless.x = 24000
    stepRider(endless, emptyInput(), { map: 'infinite', seed: 777, assist: true }, STEP)
    expect(endless.lastEvent.kind).not.toBe('finish')
    expect(Number.isFinite(endless.y)).toBe(true)
    expect(endless.z).toBeGreaterThan(1000000)
  })
})
