import * as THREE from 'three'
import { drawFlag, nationByCode } from '../data/nations.ts'
import { clamp, damp, lerp, smooth } from '../sim/math.ts'

/** Places in metres behind the podium: winner in the middle and highest. */
const POLES = [{ x: 0, top: 4.2 }, { x: -2.1, top: 3.75 }, { x: 2.1, top: 3.45 }] as const
const BEHIND = -3.4, HALF_MAST = 1.4, HOIST_SECONDS = 9
const WIDTH = 1.35, HEIGHT = 0.9, SEGMENTS = 22, ROWS = 8

function flagTexture(nation: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas'); canvas.width = 384; canvas.height = 256
  drawFlag(canvas.getContext('2d')!, nationByCode(nation).flag, 0, 0, canvas.width, canvas.height)
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; return texture
}
/** Cloth held at the pole. Without wind it hangs down in folds, a breeze lifts it and sends waves to the free edge. `lift` 0..1. */
function wave(cloth: THREE.PlaneGeometry, time: number, lift: number) {
  const position = cloth.attributes.position as THREE.BufferAttribute, uv = cloth.attributes.uv!, hang = (1 - lift) * 1.12, reach = Math.cos(hang), drop = Math.sin(hang)
  for (let i = 0; i < position.count; i++) {
    const a = uv.getX(i), b = uv.getY(i), sag = a * a * (1 - lift) * 0.12 * (1 - b), roll = Math.sin(a * 6.4 - time * (3.2 + 3 * lift) + b * 0.9) + 0.45 * Math.sin(a * 13.7 - time * (5.1 + 4 * lift) - b * 2.3), fold = Math.sin(a * 19 + b * 3.5 + time * 0.5) * (1 - lift) * 0.055
    position.setXYZ(i, a * WIDTH * reach + sag, (b - 0.5) * HEIGHT - a * WIDTH * drop * (0.72 + 0.28 * b) - Math.abs(roll) * 0.012 * a, roll * (0.025 + 0.055 * lift) * Math.sqrt(a) + fold * Math.sqrt(a))
  }
  position.needsUpdate = true; cloth.computeVertexNormals()
}

/** Three poles; the flags of the medal winners rise during the ceremony. */
export class PodiumFlags extends THREE.Group {
  private lift = 0.4
  private flags: { mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>; top: number }[] = []
  constructor(nations: string[]) {
    super()
    const metal = new THREE.MeshStandardMaterial({ color: '#dfe6ee', roughness: 0.35, metalness: 0.6 })
    nations.slice(0, POLES.length).forEach((nation, i) => {
      const { x, top } = POLES[i]!, height = top + 0.25
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, height, 10), metal); pole.position.set(x, height / 2, BEHIND); pole.castShadow = true
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(WIDTH, HEIGHT, SEGMENTS, ROWS), new THREE.MeshStandardMaterial({ map: flagTexture(nation), roughness: 0.8, side: THREE.DoubleSide })); mesh.castShadow = true
      this.add(pole, mesh); this.flags.push({ mesh, top })
    })
  }
  update(time: number, dt: number, wind: number) {
    this.lift = damp(this.lift, clamp(0.16 + wind / 5.5, 0.16, 1), 0.9, dt)
    const raised = smooth(clamp((time - 2) / HOIST_SECONDS, 0, 1))
    this.flags.forEach(({ mesh, top }, i) => { mesh.position.set(POLES[i]!.x + 0.04, lerp(HALF_MAST, top - HEIGHT / 2, raised), BEHIND); wave(mesh.geometry, time + i * 1.7, clamp(this.lift * (0.9 + 0.1 * Math.sin(time * 0.7 + i)), 0, 1)) })
  }
}
