import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import { rideView } from '../components/ridePresentation'
import { buildTerrainGeometry } from '../materials/terrainGeometry'
import { makeSnowMaterial } from '../materials/snowMaterial'
import { getCourse } from '../systems/courses'
import { TILE_X, TILE_Z } from '../systems/terrain'
import type { MapId } from '../systems/types'
import { MountainProps } from './MountainProps'
import { ParkFeatures } from './ParkFeatures'

function TerrainTile({ tx, tz, map, seed, material }: { tx: number; tz: number; map: MapId; seed: number; material: ReturnType<typeof makeSnowMaterial> }) {
  const geometry = useMemo(() => buildTerrainGeometry(tx, tz, map, seed), [tx, tz, map, seed])
  useEffect(() => () => geometry.dispose(), [geometry])
  return <mesh geometry={geometry} material={material} receiveShadow position={[tx * TILE_X, -tz * TILE_Z * getCourse(map).slope, tz * TILE_Z]} />
}

export function SnowTerrain({ map, seed }: { map: MapId; seed: number }) {
  const root = useRef<Group>(null)
  // eslint-disable-next-line no-restricted-syntax -- Reconciliation only when a 120×192m streaming boundary changes.
  const [center, setCenter] = useState({ x: 0, z: 0 })
  const centerRef = useRef(center)
  const material = useMemo(() => makeSnowMaterial(), [])
  useEffect(() => () => material.dispose(), [material])
  const tiles = useMemo(() => {
    const list: { tx: number; tz: number }[] = []
    for (let z = -1; z <= 4; z++) for (let x = -3; x <= 2; x++) list.push({ tx: center.x + x, tz: center.z + z })
    return list
  }, [center])
  useFrame(() => {
    if (root.current) root.current.position.set(-rideView.originX, -rideView.originY, -rideView.originZ)
    const x = Math.floor(rideView.originX / TILE_X), z = Math.floor(rideView.originZ / TILE_Z)
    if (x !== centerRef.current.x || z !== centerRef.current.z) {
      centerRef.current = { x, z }
      setCenter(centerRef.current)
    }
  })
  return <group ref={root}>
    {tiles.map(tile => <TerrainTile key={`${tile.tx}:${tile.tz}`} {...tile} map={map} seed={seed} material={material} />)}
    <MountainProps tiles={tiles} map={map} seed={seed} />
    <ParkFeatures center={center} map={map} seed={seed} />
  </group>
}
