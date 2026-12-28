import * as THREE from 'three'
import { drawFlag, nationByCode } from '../data/nations.ts'
import { clamp, lerp, smooth } from '../sim/math.ts'

/** Places in metres behind the podium: winner in the middle and highest. */
const POLES = [{ x: 0, top: 4.2 }, { x: -2.1, top: 3.75 }, { x: 2.1, top: 3.45 }] as const
const BEHIND = -3.4, HALF_MAST = 1.4, HOIST_SECONDS = 9
const WIDTH = 1.35, HEIGHT = 0.9, SEGMENTS = 14

function flagTexture(nation: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas'); canvas.width = 384; canvas.height = 256
  drawFlag(canvas.getContext('2d')!, nationByCode(nation).flag, 0, 0, canvas.width, canvas.height)
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; return texture
}
function wave(cloth: THREE.PlaneGeometry, time: number) {
  const position = cloth.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < position.count; i++) { const along = position.getX(i) / WIDTH + 0.5; position.setZ(i, Math.sin(along * 7 - time * 3.4) * 0.07 * along) }
  position.needsUpdate = true; cloth.computeVertexNormals()
}

/** Three poles; the flags of the medal winners rise during the ceremony. */
export class PodiumFlags extends THREE.Group {
  private flags: { mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>; top: number }[] = []
  constructor(nations: string[]) {
    super()
    const metal = new THREE.MeshStandardMaterial({ color: '#dfe6ee', roughness: 0.35, metalness: 0.6 })
    nations.slice(0, POLES.length).forEach((nation, i) => {
      const { x, top } = POLES[i]!, height = top + 0.25
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, height, 10), metal); pole.position.set(x, height / 2, BEHIND); pole.castShadow = true
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(WIDTH, HEIGHT, SEGMENTS, 1), new THREE.MeshStandardMaterial({ map: flagTexture(nation), roughness: 0.8, side: THREE.DoubleSide })); mesh.castShadow = true
      this.add(pole, mesh); this.flags.push({ mesh, top })
    })
  }
  update(time: number) {
    const raised = smooth(clamp((time - 2) / HOIST_SECONDS, 0, 1))
    this.flags.forEach(({ mesh, top }, i) => { mesh.position.set(POLES[i]!.x + WIDTH / 2 + 0.04, lerp(HALF_MAST, top - HEIGHT / 2, raised), BEHIND); wave(mesh.geometry, time + i) })
  }
}
