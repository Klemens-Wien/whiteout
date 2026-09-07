import { BufferGeometry, Float32BufferAttribute, Color } from 'three'
import { featuresNear, terrainHeight, TILE_X, TILE_Z } from '../systems/terrain'
import { getCourse } from '../systems/courses'
import type { MapId } from '../systems/types'

function terrainRows(tz: number, map: MapId, seed: number) {
  const start = tz * TILE_Z
  const rows = new Set(Array.from({ length: 65 }, (_, i) => start + i * TILE_Z / 64))
  for (const feature of featuresNear(start + TILE_Z / 2, map, seed)) {
    if (feature.kind !== 'ramp') continue
    const lip = feature.z + feature.length
    for (const z of [lip, lip + .005]) if (z > start && z < start + TILE_Z) rows.add(z)
  }
  return [...rows].sort((a, b) => a - b)
}

export function buildTerrainGeometry(tx: number, tz: number, map: MapId, seed: number) {
  const course = getCourse(map)
  const vertices: number[] = [], indices: number[] = [], colors: number[] = [], normals: number[] = []
  const nx = 40, rows = terrainRows(tz, map, seed)
  const snow = new Color(course.snow), shadow = new Color('#a8c2d3')
  for (let iz = 0; iz < rows.length; iz++) {
    for (let ix = 0; ix <= nx; ix++) {
      const x = tx * TILE_X + ix * TILE_X / nx, z = rows[iz]
      const y = terrainHeight(x, z, map, seed)
      vertices.push(ix * TILE_X / nx, y + tz * TILE_Z * course.slope, z - tz * TILE_Z)
      const dx = (terrainHeight(x + .2, z, map, seed) - terrainHeight(x - .2, z, map, seed)) / .4
      const dz = (terrainHeight(x, z + .2, map, seed) - terrainHeight(x, z - .2, map, seed)) / .4
      const length = Math.hypot(dx, 1, dz)
      normals.push(-dx / length, 1 / length, -dz / length)
      const slope = Math.abs(dx)
      const color = snow.clone().lerp(shadow, Math.min(.4, slope * .15))
      colors.push(color.r, color.g, color.b)
      if (iz < rows.length - 1 && ix < nx) {
        const a = iz * (nx + 1) + ix, b = a + nx + 1
        indices.push(a, b, a + 1, a + 1, b, b + 1)
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  geometry.setIndex(indices)
  return geometry
}
