import { useGLTF } from '@react-three/drei'
import { useLayoutEffect, useMemo, useRef, useEffect } from 'react'
import { InstancedMesh, Matrix4, Object3D, Quaternion, Vector3 } from 'three'
import pineUrl from './assets/pine.glb?meshopt'
import rockUrl from './assets/rock.glb?meshopt'
import lodgeUrl from './assets/lodge.glb?meshopt'
import { obstaclesInTile, randomAt, terrainHeight, TILE_X, TILE_Z } from '../systems/terrain'
import type { MapId } from '../systems/types'
import { getCourse } from '../systems/courses'
import { bakePropMeshes } from '../materials/propGeometry'
import type { BakedProp } from '../materials/propGeometry'

function useBakedProp(url: string) {
  const { scene } = useGLTF(url)
  const baked = useMemo(() => bakePropMeshes(scene), [scene])
  useEffect(() => () => baked.forEach(part => part.geometry.dispose()), [baked])
  return baked
}

function InstancedPart({ part, transforms }: { part: BakedProp; transforms: Matrix4[] }) {
  const mesh = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    if (!mesh.current) return
    transforms.forEach((matrix, i) => mesh.current!.setMatrixAt(i, matrix))
    mesh.current.count = transforms.length
    mesh.current.instanceMatrix.needsUpdate = true
    mesh.current.computeBoundingSphere()
  }, [transforms])
  return <instancedMesh ref={mesh} args={[part.geometry, part.material, 1024]} castShadow receiveShadow />
}

function InstancedProp({ url, transforms }: { url: string; transforms: Matrix4[] }) {
  const parts = useBakedProp(url)
  return <>{parts.map((part, index) => <InstancedPart key={index} part={part} transforms={transforms} />)}</>
}

export function MountainProps({ tiles, map, seed }: { tiles: { tx: number; tz: number }[]; map: MapId; seed: number }) {
  const anchor = useMemo(() => {
    const x = tiles[0].tx * TILE_X, z = tiles[0].tz * TILE_Z
    return new Vector3(x, -z * getCourse(map).slope, z)
  }, [tiles, map])
  const transforms = useMemo(() => {
    const trees: Matrix4[] = [], rocks: Matrix4[] = []
    const object = new Object3D()
    for (const tile of tiles) for (const obstacle of obstaclesInTile(tile.tx, tile.tz, map, seed)) {
      object.position.set(obstacle.x - anchor.x, terrainHeight(obstacle.x, obstacle.z, map, seed) - .05 - anchor.y, obstacle.z - anchor.z)
      object.rotation.set(0, randomAt(Math.floor(obstacle.x), Math.floor(obstacle.z), seed) * Math.PI * 2, 0)
      object.scale.setScalar(obstacle.scale)
      object.updateMatrix()
      ;(obstacle.kind === 'tree' ? trees : rocks).push(object.matrix.clone())
    }
    return { trees, rocks }
  }, [tiles, map, seed, anchor])
  const lodge = useMemo(() => [new Matrix4().compose(new Vector3(-31, terrainHeight(-31, 15, map, seed), 15).sub(anchor), new Quaternion(), new Vector3(1, 1, 1))], [map, seed, anchor])
  return <group position={anchor}>
    <InstancedProp url={pineUrl} transforms={transforms.trees} />
    <InstancedProp url={rockUrl} transforms={transforms.rocks} />
    <InstancedProp url={lodgeUrl} transforms={lodge} />
  </group>
}
