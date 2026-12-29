import * as THREE from 'three'

/** From the ear shell under the chin, metres from the head joint, for the left side. */
const PATH: [number, number, number][] = [[0.09, 0.012, 0.004], [0.086, -0.018, 0.018], [0.07, -0.048, 0.042], [0.04, -0.068, 0.066], [0, -0.074, 0.076]]
const HALF_WIDTH = 0.0075, THICK = 0.0022, STEPS = 28
let shared: THREE.BufferGeometry | null = null

function ribbon(): THREE.BufferGeometry {
  const points = [...PATH, ...PATH.slice(0, -1).reverse().map(([x, y, z]) => [-x, y, z] as [number, number, number])], curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
  const pos: number[] = [], index: number[] = [], middle = new THREE.Vector3(0, 0.02, 0.02)
  for (let i = 0; i <= STEPS; i++) {
    const at = curve.getPoint(i / STEPS), along = curve.getTangent(i / STEPS), out = at.clone().sub(middle).normalize(), wide = along.clone().cross(out).normalize()
    for (const [w, t] of [[-1, 0], [1, 0], [1, 1], [-1, 1]] as const) { const p = at.clone().addScaledVector(wide, w * HALF_WIDTH).addScaledVector(out, t * THICK); pos.push(p.x, p.y, p.z) }
    if (i < STEPS) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + ((k + 1) % 4); index.push(a, a + 4, b, b, a + 4, b + 4) }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index)
  const flat = g.toNonIndexed(), buckle = new THREE.BoxGeometry(0.004, 0.02, 0.017).rotateZ(-0.5).translate(0.0815, -0.034, 0.03).toNonIndexed()
  const all = new Float32Array(flat.getAttribute('position').array.length + buckle.getAttribute('position').array.length)
  all.set(flat.getAttribute('position').array as Float32Array); all.set(buckle.getAttribute('position').array as Float32Array, flat.getAttribute('position').array.length)
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(all, 3)); out.computeVertexNormals(); return out
}
export const chinStrap = () => (shared ??= ribbon())
