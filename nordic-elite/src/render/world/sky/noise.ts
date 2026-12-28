import * as THREE from 'three'

const SIZE = 64
/** Lattice values that repeat after `period` cells, so that the volume tiles. */
function lattice(period: number, seed: number, channels: number): Float32Array {
  const out = new Float32Array(period ** 3 * channels)
  let s = seed >>> 0
  for (let i = 0; i < out.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; out[i] = ((s >>> 8) & 0xffff) / 0xffff }
  return out
}
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
function valueNoise(period: number, seed: number) {
  const grid = lattice(period, seed, 1), at = (x: number, y: number, z: number) => grid[((z % period) * period + (y % period)) * period + (x % period)]!
  return (x: number, y: number, z: number) => {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = ease(x - i), v = ease(y - j), w = ease(z - k)
    const row = (b: number, c: number) => at(i, b, c) * (1 - u) + at(i + 1, b, c) * u
    const slab = (c: number) => row(j, c) * (1 - v) + row(j + 1, c) * v
    return slab(k) * (1 - w) + slab(k + 1) * w
  }
}
/** 1 in the middle of a cell, 0 between cells: the puffy part of a cumulus. */
function cellNoise(period: number, seed: number) {
  const grid = lattice(period, seed, 3), wrap = (v: number) => ((v % period) + period) % period
  return (x: number, y: number, z: number) => {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let best = 9
    for (let c = k - 1; c <= k + 1; c++) for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) {
      const n = ((wrap(c) * period + wrap(b)) * period + wrap(a)) * 3
      const d = (a + grid[n]! - x) ** 2 + (b + grid[n + 1]! - y) ** 2 + (c + grid[n + 2]! - z) ** 2
      if (d < best) best = d
    }
    return Math.max(0, 1 - Math.sqrt(best))
  }
}
function build(): Uint8Array {
  const smooth = [4, 8, 16].map((p, i) => valueNoise(p, 11 + i)), puffs = [4, 8, 16].map((p, i) => cellNoise(p, 31 + i)), data = new Uint8Array(SIZE ** 3 * 2)
  let n = 0
  for (let z = 0; z < SIZE; z++) for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const at = (f: (x: number, y: number, z: number) => number, p: number) => f((x / SIZE) * p, (y / SIZE) * p, (z / SIZE) * p)
    const soft = at(smooth[0]!, 4) * 0.55 + at(smooth[1]!, 8) * 0.3 + at(smooth[2]!, 16) * 0.15
    const a = at(puffs[0]!, 4), b = at(puffs[1]!, 8), c = at(puffs[2]!, 16)
    data[n++] = Math.round(255 * Math.min(1, soft * 0.62 + (a * 0.6 + b * 0.28 + c * 0.12) * 0.52)); data[n++] = Math.round(255 * Math.min(1, b * 0.62 + c * 0.38))
  }
  return data
}
let volume: THREE.Data3DTexture | null = null
/** Tileable noise volume. r = cloud body, g = fine puffs. Computed once per session, nothing to download. */
export function cloudNoise(): THREE.Data3DTexture {
  if (volume) return volume
  volume = new THREE.Data3DTexture(build(), SIZE, SIZE, SIZE)
  volume.format = THREE.RGFormat; volume.type = THREE.UnsignedByteType; volume.unpackAlignment = 1
  volume.minFilter = volume.magFilter = THREE.LinearFilter; volume.wrapS = volume.wrapT = volume.wrapR = THREE.RepeatWrapping
  volume.needsUpdate = true
  return volume
}
