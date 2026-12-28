import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'

/** The build packs models as JSON (see vite.config.ts): some hosts hand out .glb files only as downloads. */
export async function loadGltf(url: string): Promise<GLTF> {
  if (import.meta.env.DEV) return new GLTFLoader().loadAsync(url)
  const r = await fetch(`${url}.json`); if (!r.ok) throw new Error(`${url}: ${r.status}`)
  const { glb } = (await r.json()) as { glb: string }
  return new GLTFLoader().parseAsync(Uint8Array.from(atob(glb), (c) => c.charCodeAt(0)).buffer, '')
}
