import { afterEach, describe, expect, it, vi } from 'vitest'
import { createRider, emptyInput, stepRider } from './simulation'
import { naturalTakeoff } from './simulationSurface'
import * as terrain from './terrain'

const options = { map: 'infinite' as const, seed: 777, assist: true }

afterEach(() => vi.restoreAllMocks())

describe('natural surface departures', () => {
  it('launches from an actual generated ridge away from park features', () => {
    const rider = createRider('infinite', 777)
    Object.assign(rider, { x: 120, z: 100, speed: 45, vx: 23 })
    rider.y = terrain.terrainHeight(rider.x, rider.z, 'infinite', 777)
    stepRider(rider, { ...emptyInput(), steer: 1 }, options, 1 / 60)
    expect(rider.grounded).toBe(false)
    expect(rider.lastFeature).toBe('')
    expect(rider.y).toBeGreaterThan(terrain.terrainHeight(rider.x, rider.z, 'infinite', 777))
  })

  it('retains ground contact on ordinary rolling slopes', () => {
    vi.spyOn(terrain, 'featuresNear').mockReturnValue([])
    vi.spyOn(terrain, 'terrainHeight').mockImplementation((_x, z) => -z * 0.2 - (z - 50) ** 2 * 0.001)
    const rider = createRider('infinite', 777)
    Object.assign(rider, { z: 50, y: -10, speed: 40 })
    expect(naturalTakeoff(rider, options)).toBeNull()
    stepRider(rider, emptyInput(), options, 1 / 60)
    expect(rider.grounded).toBe(true)
    expect(rider.y).toBe(terrain.terrainHeight(rider.x, rider.z, 'infinite', 777))
  })

  it('flies off a convex ridge with the incoming surface momentum', () => {
    vi.spyOn(terrain, 'featuresNear').mockReturnValue([])
    vi.spyOn(terrain, 'terrainHeight').mockImplementation((_x, z) => -z * 0.2 - (z - 50) ** 2 * 0.012)
    const rider = createRider('infinite', 777)
    Object.assign(rider, { z: 50, y: -10, speed: 40 })
    const takeoff = naturalTakeoff(rider, options)
    expect(takeoff).not.toBeNull()
    expect(takeoff!.verticalSpeed).toBeLessThan(0)
    stepRider(rider, emptyInput(), options, 1 / 60)
    expect(rider.grounded).toBe(false)
    expect(rider.y).toBeGreaterThan(terrain.terrainHeight(rider.x, rider.z, 'infinite', 777))
    expect(rider.lastEvent.kind).toBe('jump')
  })
})
