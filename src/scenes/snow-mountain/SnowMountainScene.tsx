import { Suspense, useEffect, useSyncExternalStore } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { ACESFilmicToneMapping, PCFSoftShadowMap, SRGBColorSpace } from 'three'
import { useReportInitialRenderReady } from '../../features/bootstrap'
import { gameStore } from '../../features/snowboarding/components/gameStore'
import { getCourse } from '../../features/snowboarding/systems/courses'
import { SnowTerrain } from '../../features/snowboarding/entities/SnowTerrain'
import { Snowboarder } from '../../features/snowboarding/entities/Snowboarder'
import { BoardTracks, Powder, RiderShadow } from '../../features/snowboarding/entities/Powder'
import { MountainAtmosphere } from './MountainAtmosphere'
import { FollowingSun, MountainCamera } from './MountainCamera'
import type { MapId } from '../../features/snowboarding/systems/types'

function SceneReady() {
  useReportInitialRenderReady()
  const { gl, scene, camera } = useThree()
  useEffect(() => {
    if (!import.meta.env.DEV) return
    Object.defineProperty(window, '__WHITEOUT_RENDER', { configurable: true, value: { gl, scene, camera } })
  }, [gl, scene, camera])
  return null
}

export function SnowMountainScene() {
  const selection = useSyncExternalStore(gameStore.subscribe, () => {
    const s = gameStore.getSnapshot()
    return `${s.map}:${s.seed}:${s.settings.quality}`
  })
  const [mapId, seedString, quality] = selection.split(':')
  const map = mapId as MapId, seed = Number(seedString), course = getCourse(map)
  return <Canvas camera={{ fov: 62, near: .15, far: 3500, position: [32, 27, -42] }} dpr={quality === 'high' ? [1, 1.5] : 1} shadows={quality === 'high' ? { type: PCFSoftShadowMap } : false} gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: ACESFilmicToneMapping, outputColorSpace: SRGBColorSpace }} style={{ position: 'absolute', inset: 0 }}>
    <color attach="background" args={[course.sky]} />
    <fog attach="fog" args={[course.fog, 210, 710]} />
    <hemisphereLight args={['#c4e8ff', '#99b5c2', 1.6]} />
    <FollowingSun color={course.sun} />
    <MountainCamera />
    <MountainAtmosphere map={map} />
    <Suspense fallback={null}>
      <SnowTerrain key={`${map}:${seed}`} map={map} seed={seed} />
      <Snowboarder />
      <RiderShadow />
      <BoardTracks />
      <Powder />
      <SceneReady />
    </Suspense>
  </Canvas>
}
