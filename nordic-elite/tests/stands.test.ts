import { describe, expect, it } from 'vitest'
import { longestFree } from '../src/render/world/hill/arena.ts'

describe('stands beside the out-run', () => {
  it('keeps the whole length where nothing crosses', () => { expect(longestFree(0, 100, () => true)).toEqual([0, 100]) })
  it('ends where a race loop passes and keeps the longer side', () => {
    const [from, to] = longestFree(0, 100, (z) => z < 30 || z > 45)
    expect(from).toBeGreaterThan(45); expect(from).toBeLessThan(50); expect(to).toBe(100)
  })
  it('leaves nothing where the loop runs all along', () => { const [from, to] = longestFree(0, 100, () => false); expect(to - from).toBeLessThanOrEqual(0) })
})
