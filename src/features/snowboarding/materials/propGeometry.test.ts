import { describe, expect, it } from 'vitest'
import { BufferAttribute, BufferGeometry, Group, Mesh, MeshBasicMaterial, Vector3 } from 'three'
import { bakePropMeshes } from './propGeometry'

describe('optimized prop geometry baking', () => {
  it('expands normalized positions before applying metre scale and offsets', () => {
    const scene = new Group()
    scene.position.set(-10, 4, 7)
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Int16Array([-32767, 0, 32767, 32767, 32767, -32767]), 3, true))
    const mesh = new Mesh(geometry, new MeshBasicMaterial())
    mesh.scale.set(3, 5, 2)
    scene.add(mesh)
    const [baked] = bakePropMeshes(scene)
    const position = baked.geometry.getAttribute('position')
    expect(position.array).toBeInstanceOf(Float32Array)
    expect(new Vector3().fromBufferAttribute(position, 0).toArray()).toEqual([-13, 4, 9])
    expect(new Vector3().fromBufferAttribute(position, 1).toArray()).toEqual([-7, 9, 5])
    expect(geometry.getAttribute('position').array).toBeInstanceOf(Int16Array)
    baked.geometry.dispose(); geometry.dispose(); mesh.material.dispose()
  })

  it('retains every submesh with its own material and hierarchy transform', () => {
    const scene = new Group()
    const materials = [new MeshBasicMaterial(), new MeshBasicMaterial()]
    for (let i = 0; i < 2; i++) {
      const geometry = new BufferGeometry()
      geometry.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0]), 3))
      const mesh = new Mesh(geometry, materials[i])
      mesh.position.y = 2 + i
      scene.add(mesh)
    }
    const result = bakePropMeshes(scene)
    expect(result).toHaveLength(2)
    expect(result.map(part => part.geometry.getAttribute('position').getY(0))).toEqual([2, 3])
    expect(result.map(part => part.material)).toEqual(materials)
    result.forEach(part => part.geometry.dispose())
    scene.traverse(object => { if (object instanceof Mesh) object.geometry.dispose() })
    materials.forEach(material => material.dispose())
  })
})
