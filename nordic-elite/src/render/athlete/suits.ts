import * as THREE from 'three'
import { ASSET } from './paths.ts'

export type SuitDiscipline = 'jump' | 'xc'

/** One grey sheet per nation: columns jump | ski, three rows for the colour regions B, C, D. */
const TILE = 512
const SHEET_WIDTH = TILE * 2
const REGIONS = 3

const sheets = new Map<string, Promise<Uint8Array>>()
const decoded = new Map<string, Uint8Array>()
const masks = new Map<string, THREE.DataTexture>()

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(`Bild fehlt: ${url}`))
    image.src = url
  })
}

/** Keeps one byte per pixel. Measured: 15 sheets take 23 MB this way, 94 MB as RGBA. */
async function decodeSheet(code: string): Promise<Uint8Array> {
  const image = await loadImage(ASSET(`suits/${code}.webp`))
  const canvas = document.createElement('canvas')
  canvas.width = SHEET_WIDTH; canvas.height = TILE * REGIONS
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  context.drawImage(image, 0, 0)
  const rgba = context.getImageData(0, 0, canvas.width, canvas.height).data
  const grey = new Uint8Array(rgba.length / 4)
  for (let i = 0; i < grey.length; i++) grey[i] = rgba[i * 4]!
  decoded.set(code, grey)
  return grey
}

function sheet(code: string): Promise<Uint8Array> {
  const known = sheets.get(code)
  if (known) return known
  const loading = decodeSheet(code)
  loading.catch(() => sheets.delete(code))
  sheets.set(code, loading)
  return loading
}

function emptyMask(): THREE.DataTexture {
  const mask = new THREE.DataTexture(new Uint8Array(TILE * TILE * 4), TILE, TILE, THREE.RGBAFormat)
  mask.wrapS = mask.wrapT = THREE.ClampToEdgeWrapping
  mask.minFilter = THREE.LinearMipmapLinearFilter; mask.magFilter = THREE.LinearFilter
  mask.generateMipmaps = true; mask.anisotropy = 4; mask.needsUpdate = true
  return mask
}

function fillMask(mask: THREE.DataTexture, grey: Uint8Array, discipline: SuitDiscipline) {
  const target = mask.image.data as Uint8Array, left = discipline === 'jump' ? 0 : TILE
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    const o = ((TILE - 1 - y) * TILE + x) * 4
    for (let region = 0; region < REGIONS; region++) target[o + region] = grey[(y + region * TILE) * SHEET_WIDTH + left + x]!
    target[o + 3] = 255
  }
  mask.needsUpdate = true
}

/** Pattern of a national suit. Shows the base colour until the sheet has arrived. */
export function suitMask(code: string, discipline: SuitDiscipline): THREE.DataTexture {
  const key = code + discipline, known = masks.get(key)
  if (known) return known
  const mask = emptyMask(), grey = decoded.get(code)
  masks.set(key, mask)
  if (grey) fillMask(mask, grey, discipline)
  else sheet(code).then((loaded) => fillMask(mask, loaded, discipline)).catch(() => masks.delete(key))
  return mask
}

/** Resolves once the suits of these nations can be shown without a flash of plain colour. */
export const suitsReady = (codes: string[]): Promise<unknown> => Promise.allSettled([...new Set(codes)].map(sheet))
