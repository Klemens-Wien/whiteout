import { beforeEach, describe, expect, it, vi } from 'vitest'
import { gameStore } from './gameStore'

vi.mock('./audioEngine', () => ({ gameAudio: { start: vi.fn(), pause: vi.fn(), settings: vi.fn(), update: vi.fn(), finish: vi.fn() } }))

beforeEach(() => {
  Object.defineProperty(document, 'hidden', { configurable: true, value: false })
  gameStore.start('alpine', 101)
})

describe('snowboard external store', () => {
  it('consumes a quick press and release exactly once across multiple catch-up ticks', () => {
    gameStore.setInput({ jump: true })
    gameStore.setInput({ jump: false })
    gameStore.tick(1 / 30)
    expect(gameStore.getRider().grounded).toBe(false)
    expect(gameStore.getRider().lastEvent.id).toBe(1)
    expect(gameStore.getRider().airTime).toBeCloseTo(2 / 60)
    expect(gameStore.getPreviousRider().airTime).toBeCloseTo(1 / 60)
  })

  it('pauses for long stalls and resumes with no accumulated jump', () => {
    const initial = gameStore.getRider().z
    gameStore.tick(3)
    expect(gameStore.getSnapshot().phase).toBe('paused')
    expect(gameStore.getRider().z).toBe(initial)
    gameStore.setInput({ boost: true })
    gameStore.resume()
    gameStore.tick(1 / 60)
    expect(gameStore.getSnapshot().phase).toBe('playing')
    expect(gameStore.getRider().z - initial).toBeLessThan(0.3)
    expect(gameStore.getRider().boost).toBeGreaterThanOrEqual(70)
  })

  it('freezes hidden tabs and publishes immutable snapshots at 20 Hz', () => {
    const listener = vi.fn()
    const initial = gameStore.getSnapshot()
    const unsubscribe = gameStore.subscribe(listener)
    for (let index = 0; index < 60; index++) gameStore.tick(1 / 60)
    expect(listener).toHaveBeenCalledTimes(20)
    expect(initial.rider.z).toBe(0)
    expect(Object.isFrozen(initial.rider)).toBe(true)
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    gameStore.tick(1 / 60)
    expect(gameStore.getSnapshot().phase).toBe('paused')
    unsubscribe()
  })

  it('combines independent keyboard and touch holds without duplicate release', () => {
    gameStore.setSourceInput('keyboard', { jump: true })
    gameStore.setInput({ jump: true })
    gameStore.setSourceInput('keyboard', { jump: false, jumpReleased: true })
    gameStore.tick(1 / 60)
    expect(gameStore.getRider().grounded).toBe(true)
    gameStore.setInput({ jump: false })
    gameStore.tick(1 / 60)
    expect(gameStore.getRider().grounded).toBe(false)
    expect(gameStore.getRider().lastEvent.id).toBe(1)
  })

  it('cancels a touch charge without jumping or erasing another source release', () => {
    gameStore.setSourceInput('touch:jump', { jump: true })
    gameStore.tick(1 / 60)
    gameStore.cancelSourceInput('touch:jump')
    gameStore.tick(1 / 60)
    expect(gameStore.getRider().grounded).toBe(true)
    expect(gameStore.getRider().charge).toBe(0)
    gameStore.setSourceInput('keyboard', { jump: true })
    gameStore.setSourceInput('keyboard', { jump: false, jumpReleased: false })
    gameStore.cancelSourceInput('touch:jump')
    gameStore.tick(1 / 60)
    expect(gameStore.getRider().grounded).toBe(false)
    expect(gameStore.getRider().lastEvent.id).toBe(1)
  })
})
