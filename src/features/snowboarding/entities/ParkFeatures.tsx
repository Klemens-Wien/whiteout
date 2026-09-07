import { useEffect, useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import { BufferGeometry, Float32BufferAttribute, DoubleSide } from 'three'
import flagUrl from './assets/flag.glb?meshopt'
import { featuresNear, terrainHeight, TILE_X, TILE_Z } from '../systems/terrain'
import { getCourse } from '../systems/courses'
import type { CourseFeature, MapId } from '../systems/types'
import { buildRailGeometry } from '../materials/railGeometry'

function ResortFlag({ x, z, map, seed }: { x: number; z: number; map: MapId; seed: number }) {
  const { scene } = useGLTF(flagUrl)
  const model = useMemo(() => scene.clone(true), [scene])
  return <primitive object={model} position={[x, terrainHeight(x, z, map, seed), z]} />
}

function SurfaceStripe({ feature, side, map, seed }: { feature: CourseFeature; side: number; map: MapId; seed: number }) {
  const base = terrainHeight(feature.x, feature.z, map, seed)
  const geometry = useMemo(() => {
    const vertices: number[] = [], indices: number[] = []
    for (let i = 0; i <= 42; i++) {
      const z = feature.z + i / 42 * (feature.length - .12)
      const x = feature.x + feature.width * side * .47
      for (const offset of [-.22, .22]) vertices.push(x + offset - feature.x, terrainHeight(x + offset, z, map, seed) + .035 - base, z - feature.z)
      if (i < 42) { const v = i * 2; indices.push(v, v + 2, v + 1, v + 1, v + 2, v + 3) }
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(vertices, 3)); g.setIndex(indices); g.computeVertexNormals()
    return g
  }, [feature, side, map, seed, base])
  useEffect(() => () => geometry.dispose(), [geometry])
  return <mesh geometry={geometry} position={[feature.x, base, feature.z]}><meshBasicMaterial color={feature.kind === 'halfpipe' ? '#5bb3db' : '#e97945'} side={DoubleSide} transparent opacity={.75} /></mesh>
}

function Rail({ feature, map, seed }: { feature: CourseFeature; map: MapId; seed: number }) {
  const base = terrainHeight(feature.x, feature.z, map, seed)
  const geometry = useMemo(() => buildRailGeometry(feature, map, seed), [feature, map, seed])
  useEffect(() => () => geometry.dispose(), [geometry])
  return <group position={[feature.x, base, feature.z]}>
    <mesh castShadow geometry={geometry}><meshStandardMaterial color="#48c7cf" metalness={.6} roughness={.3} /></mesh>
    {[2, feature.length * .5, feature.length - 2].map(z => {
      const ground = terrainHeight(feature.x, feature.z + z, map, seed) - base
      const height = feature.height - .18
      return <group key={z} position={[0, ground, z]}>
        <mesh castShadow position-y={height / 2}><boxGeometry args={[.18, height, .18]} /><meshStandardMaterial color="#172e3e" /></mesh>
        <mesh position-y={.06}><boxGeometry args={[1.6, .12, .7]} /><meshStandardMaterial color="#172e3e" /></mesh>
      </group>
    })}
  </group>
}

function FinishGate({ map, seed }: { map: MapId; seed: number }) {
  const course = getCourse(map)
  if (!course.length) return null
  const y = terrainHeight(0, course.length, map, seed)
  return <group position={[0, y, course.length]}>
    <mesh position={[-24, 5, 0]}><boxGeometry args={[.5, 10, .5]} /><meshStandardMaterial color="#ff6c38" /></mesh>
    <mesh position={[24, 5, 0]}><boxGeometry args={[.5, 10, .5]} /><meshStandardMaterial color="#ff6c38" /></mesh>
    <mesh position={[0, 9.2, 0]}><boxGeometry args={[49, 1.7, .4]} /><meshStandardMaterial color="#ff6c38" /></mesh>
    <mesh position={[0, .08, 0]} rotation-x={-Math.PI / 2}><planeGeometry args={[48, 2]} /><meshBasicMaterial color="#192c3a" /></mesh>
  </group>
}

export function ParkFeatures({ center, map, seed }: { center: { x: number; z: number }; map: MapId; seed: number }) {
  const features = useMemo(() => featuresNear(center.z * TILE_Z + 250, map, seed, center.x * TILE_X), [center, map, seed])
  return <>
    {features.map(feature => feature.kind === 'rail' ? <Rail key={feature.id} feature={feature} map={map} seed={seed} /> : <group key={feature.id}>
      <SurfaceStripe feature={feature} side={-1} map={map} seed={seed} />
      <SurfaceStripe feature={feature} side={1} map={map} seed={seed} />
      <ResortFlag x={feature.x - feature.width * .5 - 3} z={feature.z + 3} map={map} seed={seed} />
      <ResortFlag x={feature.x + feature.width * .5 + 3} z={feature.z + 3} map={map} seed={seed} />
    </group>)}
    <FinishGate map={map} seed={seed} />
  </>
}
