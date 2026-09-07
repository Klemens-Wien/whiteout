import { getCourse } from './courses'
import type { CourseFeature, MapId, Obstacle } from './types'

export const TILE_X = 120
export const TILE_Z = 192
const featuresCache = new Map<string, CourseFeature[]>()
const obstaclesCache = new Map<string, Obstacle[]>()
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))
const smooth = (v: number) => { const t = clamp(v, 0, 1); return t * t * (3 - 2 * t) }

export function randomAt(x: number, z: number, seed: number): number {
  let n = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(seed | 0, 1442695041)
  n = Math.imul(n ^ n >>> 13, 1274126177)
  return ((n ^ n >>> 16) >>> 0) / 4294967296
}

function cached<T>(cache: Map<string, T>, key: string, make: () => T): T {
  const found = cache.get(key)
  if (found) return found
  const value = make()
  if (cache.size >= 100) cache.delete(cache.keys().next().value!)
  cache.set(key, value)
  return value
}

function sectionFeatures(section: number, band: number, map: MapId, seed: number): CourseFeature[] {
  if (section < 0) return []
  const course = getCourse(map)
  if (course.length && section * 600 >= course.length - 120) return []
  const key = `${map}:${seed}:${section}:${band}`
  return cached(featuresCache, key, () => {
    const z = section * 600
    const x = band * 240
    const big = map === 'blackdiamond'
    const left = section % 2 ? -1 : 1
    const features: CourseFeature[] = [
      { id: `${key}:a`, kind: 'ramp', x, z: z + 96, width: big ? 20 : 18, length: 18, height: big ? 7 : 4.2 },
      { id: `${key}:b`, kind: 'ramp', x: x + 28 * left, z: z + 210, width: 16, length: 24, height: big ? 9 : 6 },
      { id: `${key}:c`, kind: 'ramp', x: x - 24 * left, z: z + 462, width: 22, length: 24, height: big ? 11 : 7 },
      { id: `${key}:d`, kind: 'rail', x: x - 13 * left, z: z + 156, width: 1.4, length: 30, height: 1.25 },
      { id: `${key}:e`, kind: 'rail', x: x + 12 * left, z: z + 510, width: 1.5, length: 36, height: 1.1 },
      { id: `${key}:p`, kind: 'halfpipe', x, z: z + 282, width: map === 'bluehour' ? 42 : 36, length: 126, height: map === 'bluehour' ? 12 : 8 },
    ]
    return features.filter(f => !course.length || f.z + f.length < course.length - 75)
  })
}

export function featuresNear(z: number, map: MapId, seed: number, x = 0): CourseFeature[] {
  const section = Math.floor(z / 600)
  const band = map === 'infinite' ? Math.round(x / 240) : 0
  return [section - 1, section, section + 1].flatMap(index => sectionFeatures(index, band, map, seed))
}

export function baseHeight(x: number, z: number, map: MapId, seed: number): number {
  const course = getCourse(map)
  const localX = map === 'infinite' ? x - Math.round(x / 240) * 240 : x
  const edge = smooth((Math.abs(localX) - 40) / 105)
  const hills = Math.sin(x * .022 + z * .007 + seed) * 8 + Math.sin(z * .013 - x * .012) * 6
  const ripples = Math.sin(z * .023) * .6 + Math.sin(x * .042 + z * .012) * .5
  return -z * course.slope + ripples + edge * (18 + hills) + Math.sin(x * .006) * edge * 12
}

export function terrainHeight(x: number, z: number, map: MapId, seed: number): number {
  let extra = 0
  const section = Math.floor(z / 600)
  const band = map === 'infinite' ? Math.round(x / 240) : 0
  const features = sectionFeatures(section, band, map, seed)
  for (const f of features) {
    const dz = z - f.z
    if (dz < 0 || dz > f.length || f.kind === 'rail') continue
    const dx = Math.abs(x - f.x)
    if (f.kind === 'ramp' && dx < f.width * .5 + 4) {
      const side = 1 - smooth((dx - f.width * .5) / 4)
      extra = Math.max(extra, f.height * Math.pow(dz / f.length, 1.65) * side)
    }
    if (f.kind === 'halfpipe') {
      const wall = smooth((dx - f.width * .22) / (f.width * .28))
      const outside = 1 - smooth((dx - f.width * .56) / 12)
      const end = smooth(dz / 15) * smooth((f.length - dz) / 15)
      extra = Math.max(extra, wall * outside * f.height * end)
    }
  }
  return baseHeight(x, z, map, seed) + extra
}

export function obstaclesInTile(tx: number, tz: number, map: MapId, seed: number): Obstacle[] {
  const key = `${map}:${seed}:${tx}:${tz}`
  return cached(obstaclesCache, key, () => {
    const obstacles: Obstacle[] = []
    for (let i = 0; i < 19; i++) {
      const x = tx * TILE_X + randomAt(i + tx * 87, tz, seed) * TILE_X
      const z = tz * TILE_Z + randomAt(i + 731, tz - tx * 47, seed) * TILE_Z
      const laneX = map === 'infinite' ? x - Math.round(x / 240) * 240 : x
      if (z < 155 || Math.abs(laneX) < 19) continue
      const nearFeature = featuresNear(z, map, seed, x).some(f => Math.abs(x - f.x) < f.width * .6 + 9 && z > f.z - 16 && z < f.z + f.length + 38)
      if (nearFeature) continue
      const rock = randomAt(i, tz + tx, seed + 60) > .8
      const scale = .8 + randomAt(i + 2, tz, seed + 3) * 1.3
      obstacles.push({ id: `${key}:${i}`, kind: rock ? 'rock' : 'tree', x, z, radius: rock ? 1.8 * scale : .75 * scale, scale })
    }
    return obstacles
  })
}

export function obstaclesNear(x: number, z: number, map: MapId, seed: number): Obstacle[] {
  const tx = Math.floor(x / TILE_X), tz = Math.floor(z / TILE_Z)
  return [tx - 1, tx, tx + 1].flatMap(ix => [tz - 1, tz, tz + 1].flatMap(iz => obstaclesInTile(ix, iz, map, seed)))
}
