import * as THREE from 'three'
import { expect, test } from 'vitest'
import type { VenueGeo } from '../src/render/world/geo.ts'
import { buildTerrain } from '../src/render/world/terrain.ts'
import type { WorldTex } from '../src/render/world/textures.ts'

const hills = (x: number, z: number) => Math.sin(x * 0.21) * 1.6 + Math.cos(z * 0.17 + x * 0.05) * 2.1
const geo = {
  venue: { look: { rock: '#888888' } }, bounds: { x1: -60, x2: 60, z1: -50, z2: 50 }, bearing: 0,
  height: hills, clear: () => 50, trees: () => 0, courseDist: (x: number) => ({ d: Math.abs(x) }),
} as unknown as VenueGeo

test('things that stand on the snow use the height of the drawn triangles', () => {
  const { near, ground } = buildTerrain(geo, {} as WorldTex, 5.5, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))
  near.updateMatrixWorld()
  const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0); let exactIsOff = 0
  for (let k = 0; k < 60; k++) {
    const x = ((k * 37.7) % 116) - 58, z = ((k * 23.3) % 96) - 48
    ray.set(new THREE.Vector3(x, 40, z), down)
    const y = ray.intersectObject(near)[0]!.point.y
    expect(ground(x, z)).toBeCloseTo(y, 3); exactIsOff = Math.max(exactIsOff, Math.abs(hills(x, z) - y))
  }
  expect(exactIsOff).toBeGreaterThan(0.1)
})
