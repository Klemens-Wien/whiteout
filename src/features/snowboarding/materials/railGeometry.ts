import { BufferGeometry, Float32BufferAttribute } from 'three'
import { terrainHeight } from '../systems/terrain'
import type { CourseFeature, MapId } from '../systems/types'

export function buildRailGeometry(feature: CourseFeature, map: MapId, seed: number) {
  const base = terrainHeight(feature.x, feature.z, map, seed)
  const steps = Math.ceil(feature.length / 2)
  const vertices: number[] = [], indices: number[] = []
  for (let i = 0; i <= steps; i++) {
    const z = feature.length * i / steps
    const y = terrainHeight(feature.x, feature.z + z, map, seed) + feature.height - base
    for (const offsetY of [0, -.18]) {
      vertices.push(-feature.width / 2, y + offsetY, z, feature.width / 2, y + offsetY, z)
    }
    if (i < steps) {
      const a = i * 4, b = a + 4
      indices.push(a, b, a + 1, a + 1, b, b + 1)
      indices.push(a + 2, a + 3, b + 2, a + 3, b + 3, b + 2)
      indices.push(a, a + 2, b, a + 2, b + 2, b)
      indices.push(a + 1, b + 1, a + 3, a + 3, b + 1, b + 3)
    }
  }
  const end = steps * 4
  indices.push(0, 1, 2, 1, 3, 2, end, end + 2, end + 1, end + 1, end + 2, end + 3)
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}
