import { describe, expect, it } from 'vitest'
import { createRider, emptyInput } from './simulation'
import { bankLanding, isLandingAligned, resetAirTricks, stepAirTricks } from './tricks'

describe('air tricks', () => {
  it('offers spins, flips, all three grabs and a boost-powered cork', () => {
    const rider = createRider('alpine', 101)
    resetAirTricks(rider)
    for (let tick = 0; tick < 120; tick++) stepAirTricks(rider, { ...emptyInput(), spin: 1, flip: 1, cork: true, grab: tick < 40 ? 1 : tick < 80 ? 2 : 3 }, true, 1 / 60)
    expect(rider.airSpins).toBeGreaterThanOrEqual(4)
    expect(rider.airFlips).toBeGreaterThanOrEqual(1)
    expect(rider.grabs).toBe(7)
    expect(rider.trickText).toContain('Indy')
    expect(rider.trickText).toContain('Melon')
    expect(rider.trickText).toContain('Tailgrab')
    expect(rider.trickText).toContain('Cork')
    expect(rider.pending).toBeGreaterThan(3000)
  })

  it('awards a held grab once and assists alignment when controls release', () => {
    const rider = createRider('alpine', 101)
    for (let tick = 0; tick < 60; tick++) stepAirTricks(rider, { ...emptyInput(), grab: 2 }, true, 1 / 60)
    expect(rider.pending).toBe(260)
    rider.flip = Math.PI * 1.3
    rider.spin = Math.PI * 1.7
    expect(isLandingAligned(rider, true)).toBe(false)
    for (let tick = 0; tick < 30; tick++) stepAirTricks(rider, emptyInput(), true, 1 / 60)
    expect(isLandingAligned(rider, true)).toBe(true)
    expect(rider.flip).toBeCloseTo(Math.PI * 2)
    bankLanding(rider)
    expect(rider.score).toBeGreaterThan(0)
    expect(rider.pending).toBe(0)
    expect(rider.flip).toBe(0)
  })

  it('requires tighter landings when assistance is off', () => {
    const rider = createRider('alpine', 101)
    rider.flip = 0.8
    expect(isLandingAligned(rider, true)).toBe(true)
    expect(isLandingAligned(rider, false)).toBe(false)
    rider.flip = Math.PI
    expect(isLandingAligned(rider, true)).toBe(false)
  })
})
