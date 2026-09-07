import { useGLTF } from '@react-three/drei'
import { useLayoutEffect, useMemo, useRef, useEffect } from 'react'
import { BufferGeometry, InstancedMesh, Matrix4, Mesh, Object3D, Quaternion, Vector3 } from 'three'
import type { Material } from 'three'
import pineUrl from './assets/pine.glb?meshopt'
import rockUrl from './assets/rock.glb?meshopt'
import lodgeUrl from './assets/lodge.glb?meshopt'
import { obstaclesInTile, randomAt, terrainHeight } from '../systems/terrain'
import type { MapId } from '../systems/types'

function useBakedProp(url: string) {
  const { scene } = useGLTF(url)
  const baked = useMemo(() => {
    scene.updateMatrixWorld(true)
    let geometry = new BufferGeometry(), material: Material | Material[] | undefined
    scene.traverse(object => {
      if (object instanceof Mesh) {
        geometry = object.geometry.clone().applyMatrix4(object.matrixWorld)
        material = object.material
      }
    })
    return { geometry, material }
  }, [scene])
  useEffect(() => () => baked.geometry.dispose(), [baked])
  return baked
}

function InstancedProp({ url, transforms }: { url: string; transforms: Matrix4[] }) {
  const mesh = useRef<InstancedMesh>(null)
  const { geometry, material } = useBakedProp(url)
  useLayoutEffect(() => {
    if (!mesh.current) return
    transforms.forEach((matrix, i) => mesh.current!.setMatrixAt(i, matrix))
    mesh.current.count = transforms.length
    mesh.current.instanceMatrix.needsUpdate = true
    mesh.current.computeBoundingSphere()
  }, [transforms])
  return <instancedMesh ref={mesh} args={[geometry, material, 1024]} castShadow receiveShadow />
}

export function MountainProps({ tiles, map, seed }: { tiles: { tx: number; tz: number }[]; map: MapId; seed: number }) {
  const transforms = useMemo(() => {
    const trees: Matrix4[] = [], rocks: Matrix4[] = []
    const object = new Object3D()
    for (const tile of tiles) for (const obstacle of obstaclesInTile(tile.tx, tile.tz, map, seed)) {
      object.position.set(obstacle.x, terrainHeight(obstacle.x, obstacle.z, map, seed) - .05, obstacle.z)
      object.rotation.set(0, randomAt(Math.floor(obstacle.x), Math.floor(obstacle.z), seed) * Math.PI * 2, 0)
      object.scale.setScalar(obstacle.scale)
      object.updateMatrix()
      ;(obstacle.kind === 'tree' ? trees : rocks).push(object.matrix.clone())
    }
    return { trees, rocks }
  }, [tiles, map, seed])
  const lodge = useMemo(() => [new Matrix4().compose(new Vector3(-31, terrainHeight(-31, 15, map, seed), 15), new Quaternion(), new Vector3(1, 1, 1))], [map, seed])
  return <>
    <InstancedProp url={pineUrl} transforms={transforms.trees} />
    <InstancedProp url={rockUrl} transforms={transforms.rocks} />
    <InstancedProp url={lodgeUrl} transforms={lodge} />
  </>
}
