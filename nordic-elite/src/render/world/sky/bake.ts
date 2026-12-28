import * as THREE from 'three'
import { ATM } from '../air.ts'
import type { Atmosphere } from '../atmosphere.ts'
import { cloudNoise } from './noise.ts'
import { LIGHT_FRAGMENT, SKY_FRAGMENT, SKY_VERTEX } from './skyShader.ts'

const dome = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, toneMapped: false, vertexShader: SKY_VERTEX, fragmentShader, uniforms })
const v3 = (c: THREE.Color) => ({ value: new THREE.Vector3(c.r, c.g, c.b) })

export interface BakedSky { background: THREE.Texture; env: THREE.Texture; dispose(): void }
/** Renders the sky once into a cube map (background) and a prefiltered environment. */
export function bakeSky(r: THREE.WebGLRenderer, a: Atmosphere, size: number, seed: number): BakedSky {
  const q = a.sky, sky = dome(SKY_FRAGMENT, {
    uAtm: { value: ATM }, tNoise: { value: cloudNoise() }, uCover: { value: q.cover }, uDensity: { value: q.density }, uBase: { value: q.base }, uThick: { value: q.thick }, uScale: { value: q.scale }, uCirrus: { value: q.cirrus },
    uNight: { value: a.night }, uSunDisc: { value: q.disc }, uSteps: { value: size >= 1024 ? 72 : size >= 512 ? 48 : 32 }, uSunCloud: v3(q.sun), uTop: v3(q.top), uBottom: v3(q.bottom), uBelt: v3(q.belt),
    uShift: { value: new THREE.Vector3((seed * 7.31) % 61, (seed * 1.7) % 9, (seed * 3.97) % 53) },
  })
  const scene = new THREE.Scene(), mesh = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), sky)
  mesh.frustumCulled = false; scene.add(mesh)
  const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter }), tm = r.toneMapping
  r.toneMapping = THREE.NoToneMapping; new THREE.CubeCamera(0.1, 50, rt).update(r, scene)
  const light = dome(LIGHT_FRAGMENT, { tSky: { value: rt.texture }, uGround: v3(a.ground) }); mesh.material = light
  const pm = new THREE.PMREMGenerator(r), env = pm.fromScene(scene, 0, 0.1, 50)
  pm.dispose(); r.toneMapping = tm; sky.dispose(); light.dispose(); mesh.geometry.dispose()
  return { background: rt.texture, env: env.texture, dispose: () => { rt.dispose(); env.dispose() } }
}
