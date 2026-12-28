import * as THREE from 'three'
import { ASSET } from '../athlete/paths.ts'
import { SITES, type HeightGrid } from '../../data/sites.ts'
import type { HeightMap } from './geo.ts'
import type { GroundMap, SiteMaps } from './realgeo.ts'

const loader = new THREE.TextureLoader(), cache = new Map<string, Promise<THREE.Texture>>()
export function loadTex(name: string, o: { srgb?: boolean; repeat?: boolean; aniso?: number } = {}): Promise<THREE.Texture> {
  let p = cache.get(name)
  if (!p) {
    p = loader.loadAsync(ASSET('textures/' + name)).then((t) => { if (o.srgb) t.colorSpace = THREE.SRGBColorSpace; if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = o.aniso ?? 4; return t })
    cache.set(name, p)
  }
  return p
}
const maps = new Map<string, Promise<HeightMap>>()
export function loadHeightMap(id: string): Promise<HeightMap> {
  let p = maps.get(id)
  if (!p) {
    p = new Promise((ok, no) => {
      const im = new Image()
      im.onload = () => {
        const n = im.width, c = document.createElement('canvas'); c.width = c.height = n
        const g = c.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' })!; g.drawImage(im, 0, 0)
        const px = g.getImageData(0, 0, n, n).data, data = new Float32Array(n * n)
        for (let i = 0; i < n * n; i++) data[i] = ((px[i * 4]! * 256 + px[i * 4 + 1]!) / 65535) * 2400
        ok({ n, size: 14000, data })
      }
      im.onerror = () => no(new Error('height map ' + id)); im.src = ASSET(`textures/mtn_${id}.png`)
    })
    maps.set(id, p)
  }
  return p
}
const loadGround = (id: string, g: HeightGrid) => new Promise<GroundMap>((ok, no) => {
  const im = new Image()
  im.onload = () => {
    const n = g.n, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' })!; x.drawImage(im, 0, 0)
    const px = x.getImageData(0, 0, n, n).data, h = new Float32Array(n * n), tree = new Float32Array(n * n)
    for (let i = 0; i < n * n; i++) { h[i] = g.lo + (px[i * 4]! * 256 + px[i * 4 + 1]!) * g.step; tree[i] = px[i * 4 + 2]! / 255 } ok({ n, size: g.size, h, tree })
  }
  im.onerror = () => no(new Error('Gelände ' + id)); im.src = ASSET(`venues/${id}.png`)
})
const sites = new Map<string, Promise<SiteMaps>>()
/** Height maps, forest mask and buildings of a real place. The last three stay in memory. */
export function loadSite(id: string): Promise<SiteMaps> {
  let p = sites.get(id)
  if (!p) {
    p = Promise.all([loadGround(id + '_a', SITES[id]!.near), loadGround(id + '_b', SITES[id]!.far), fetch(ASSET(`venues/${id}.json`)).then((r) => r.json() as Promise<{ buildings: SiteMaps['buildings'] }>)]).then(([near, far, b]) => ({ id, near, far, buildings: b.buildings }))
    p.catch(() => sites.delete(id)); sites.set(id, p); if (sites.size > 3) sites.delete(sites.keys().next().value!)
  }
  return p
}
export interface WorldTex { snow: THREE.Texture; prints: THREE.Texture; rock: THREE.Texture; trees: THREE.Texture; treesN: THREE.Texture; branch: THREE.Texture }
export async function loadWorldTex(): Promise<WorldTex> {
  const [snow, prints, rock, trees, treesN, branch] = await Promise.all([
    loadTex('snow_detail.webp', { repeat: true, aniso: 8 }), loadTex('snow_prints.webp', { repeat: true, aniso: 8 }), loadTex('rock_detail.webp', { repeat: true, aniso: 8 }), loadTex('trees.webp', { srgb: true }), loadTex('trees_normal.webp'), loadTex('spruce_branch.webp', { srgb: true }),
  ])
  return { snow, prints, rock, trees, treesN, branch }
}
