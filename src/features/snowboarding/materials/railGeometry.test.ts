import { describe, expect, it } from 'vitest'
import { COURSES } from '../systems/courses'
import { featuresNear, terrainHeight } from '../systems/terrain'
import { buildRailGeometry } from './railGeometry'

describe('rendered rail contact', () => {
  it.each(COURSES)('matches $id simulation heights and full world-Z extent', course => {
    const rail = featuresNear(160, course.id, course.seed).find(feature => feature.kind === 'rail')!
    const geometry = buildRailGeometry(rail, course.id, course.seed)
    const positions = geometry.getAttribute('position')
    const base = terrainHeight(rail.x, rail.z, course.id, course.seed)
    expect(positions.getZ(0)).toBe(0)
    expect(positions.getZ(positions.count - 1)).toBe(rail.length)
    for (let i = 0; i < positions.count; i += 4) {
      const z = rail.z + positions.getZ(i)
      const collision = terrainHeight(rail.x, z, course.id, course.seed) + rail.height
      expect(positions.getY(i) + base).toBeCloseTo(collision, 5)
      expect(positions.getX(i)).toBeCloseTo(-rail.width / 2, 6)
      expect(positions.getX(i + 1)).toBeCloseTo(rail.width / 2, 6)
    }
    geometry.dispose()
  })
})
