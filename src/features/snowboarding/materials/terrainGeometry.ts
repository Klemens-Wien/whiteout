import { BufferGeometry, Float32BufferAttribute, Color } from 'three'
import { terrainHeight, TILE_X, TILE_Z } from '../systems/terrain'
import { getCourse } from '../systems/courses'
import type { MapId } from '../systems/types'

export function buildTerrainGeometry(tx: number, tz: number, map: MapId, seed: number) {
  const course = getCourse(map)
  const vertices: number[] = [], indices: number[] = [], colors: number[] = []
  const nx = 40, nz = 64
  const snow = new Color(course.snow), shadow = new Color('#a8c2d3')
  for (let iz = 0; iz <= nz; iz++) {
    for (let ix = 0; ix <= nx; ix++) {
      const x = tx * TILE_X + ix * TILE_X / nx, z = tz * TILE_Z + iz * TILE_Z / nz
      const y = terrainHeight(x, z, map, seed)
      vertices.push(ix * TILE_X / nx, y + tz * TILE_Z * course.slope, iz * TILE_Z / nz)
      const slope = Math.abs(terrainHeight(x + .2, z, map, seed) - y) * 5
      const color = snow.clone().lerp(shadow, Math.min(.4, slope * .15))
      colors.push(color.r, color.g, color.b)
      if (iz < nz && ix < nx) {
        const a = iz * (nx + 1) + ix, b = a + nx + 1
        indices.push(a, b, a + 1, a + 1, b, b + 1)
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}
