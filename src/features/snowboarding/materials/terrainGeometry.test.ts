import { describe, expect, it } from 'vitest'
import { buildTerrainGeometry } from './terrainGeometry'
import { getCourse } from '../systems/courses'
import { terrainHeight, TILE_X, TILE_Z } from '../systems/terrain'

describe('streamed terrain interfaces', () => {
  it('shares heights and normals across lateral tile edges', () => {
    const left = buildTerrainGeometry(0, 0, 'alpine', 101)
    const right = buildTerrainGeometry(1, 0, 'alpine', 101)
    const leftPositions = left.getAttribute('position'), rightPositions = right.getAttribute('position')
    const leftNormals = left.getAttribute('normal'), rightNormals = right.getAttribute('normal')
    for (let i = 40; i < leftPositions.count; i += 41) {
      const j = i - 40
      expect(leftPositions.getX(i)).toBe(TILE_X)
      expect(leftPositions.getY(i)).toBe(rightPositions.getY(j))
      expect(leftPositions.getZ(i)).toBe(rightPositions.getZ(j))
      expect([leftNormals.getX(i), leftNormals.getY(i), leftNormals.getZ(i)])
        .toEqual([rightNormals.getX(j), rightNormals.getY(j), rightNormals.getZ(j)])
    }
    left.dispose(); right.dispose()
  })

  it('shares heights and normals across downhill tile edges', () => {
    const before = buildTerrainGeometry(0, 0, 'infinite', 777)
    const after = buildTerrainGeometry(0, 1, 'infinite', 777)
    const positions = before.getAttribute('position'), nextPositions = after.getAttribute('position')
    const normals = before.getAttribute('normal'), nextNormals = after.getAttribute('normal')
    for (let x = 0; x <= 40; x++) {
      const index = positions.count - 41 + x
      expect(positions.getZ(index)).toBe(TILE_Z)
      expect(positions.getY(index)).toBeCloseTo(nextPositions.getY(x) - TILE_Z * getCourse('infinite').slope, 4)
      expect([normals.getX(index), normals.getY(index), normals.getZ(index)])
        .toEqual([nextNormals.getX(x), nextNormals.getY(x), nextNormals.getZ(x)])
    }
    before.dispose(); after.dispose()
  })

  it('ends a kicker within five millimetres of its authored lip', () => {
    const geometry = buildTerrainGeometry(0, 0, 'alpine', 101)
    const positions = geometry.getAttribute('position')
    const rows: number[] = []
    for (let i = 0; i < positions.count; i += 41) rows.push(positions.getZ(i))
    const lip = rows.findIndex(z => z === 114)
    expect(lip).toBeGreaterThan(0)
    expect(rows[lip + 1] - rows[lip]).toBeCloseTo(.005, 5)
    expect(positions.getY((lip + 1) * 41)).toBeCloseTo(terrainHeight(0, 114.005, 'alpine', 101), 4)
    geometry.dispose()
  })
})
