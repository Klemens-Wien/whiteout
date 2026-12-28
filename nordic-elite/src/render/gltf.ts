import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { unpackModel, type PackedModel } from './unpackModel.ts'

/** The build packs models as JSON (see vite.config.ts): some hosts hand out .glb files only as downloads. */
export async function loadGltf(url: string): Promise<GLTF> {
  if (import.meta.env.DEV) return new GLTFLoader().loadAsync(url)
  const r = await fetch(`${url}.json`); if (!r.ok) throw new Error(`${url}: ${r.status}`)
  return new GLTFLoader().parseAsync(unpackModel((await r.json()) as PackedModel), '')
}
