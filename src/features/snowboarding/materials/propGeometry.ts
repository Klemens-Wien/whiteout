import { Float32BufferAttribute, Mesh } from 'three'
import type { BufferGeometry, Material, Object3D } from 'three'

export type BakedProp = { geometry: BufferGeometry; material: Material | Material[] }

export function bakePropMeshes(scene: Object3D): BakedProp[] {
  scene.updateMatrixWorld(true)
  const meshes: BakedProp[] = []
  scene.traverse(object => {
    if (!(object instanceof Mesh)) return
    const geometry = object.geometry.clone()
    const source = geometry.getAttribute('position')
    const positions = new Float32Array(source.count * 3)
    for (let i = 0; i < source.count; i++) {
      positions[i * 3] = source.getX(i)
      positions[i * 3 + 1] = source.getY(i)
      positions[i * 3 + 2] = source.getZ(i)
    }
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
    geometry.applyMatrix4(object.matrixWorld)
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
    meshes.push({ geometry, material: object.material })
  })
  return meshes
}
