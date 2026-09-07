import { useGLTF } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { Group, Mesh, Object3D } from 'three'
import riderUrl from './assets/rider.glb?meshopt'
import { gameStore } from '../components/gameStore'
import { rideView } from '../components/ridePresentation'
import { terrainHeight } from '../systems/terrain'

type Articulation = { object: Object3D; y: number }

function poseParts(parts: Map<string, Articulation>, time: number) {
  const rider = gameStore.getRider()
  const crouch = rider.charge * .17 + (rider.grab ? .14 : 0)
  for (const [name, part] of parts) {
    const upper = ['torso', 'head', 'arm_l', 'arm_r'].includes(name)
    part.object.position.y = part.y - (upper ? crouch : 0)
    part.object.rotation.set(0, 0, 0)
  }
  const left = parts.get('arm_l')?.object, right = parts.get('arm_r')?.object
  const torso = parts.get('torso')?.object, head = parts.get('head')?.object
  if (left) left.rotation.x = rider.grab === 1 ? -.8 : rider.grab === 2 ? .65 : Math.sin(time * 3) * .08
  if (right) right.rotation.x = rider.grab === 3 ? .85 : rider.grab === 2 ? -.7 : -Math.sin(time * 3) * .08
  if (left) left.rotation.z = rider.grab ? -.4 : -rideView.heading * .6
  if (right) right.rotation.z = rider.grab ? -.5 : -rideView.heading * .5
  if (torso) torso.rotation.z = rideView.heading * .15 + crouch * .35
  if (head) head.rotation.y = -rideView.heading * .4
  if (rider.crashTimer > 0) {
    if (left) left.rotation.x = Math.sin(time * 17) * 1.5
    if (right) right.rotation.z = Math.cos(time * 13) * 1.3
  }
}

export function Snowboarder({ inspection = false }: { inspection?: boolean }) {
  const { scene } = useGLTF(riderUrl)
  const model = useMemo(() => {
    const clone = scene.clone(true)
    clone.traverse(object => { if (object instanceof Mesh) { object.castShadow = true; object.receiveShadow = true } })
    return clone
  }, [scene])
  const parts = useMemo(() => {
    const result = new Map<string, Articulation>()
    for (const name of ['torso', 'head', 'arm_l', 'arm_r', 'leg_l', 'leg_r', 'board']) {
      const object = model.getObjectByName(name)
      if (object) result.set(name, { object, y: object.position.y })
    }
    return result
  }, [model])
  const root = useRef<Group>(null), rotation = useRef<Group>(null)
  useFrame((_, delta) => {
    if (!root.current || !rotation.current) return
    const rider = gameStore.getRider(), snapshot = gameStore.getSnapshot()
    if (inspection) { poseParts(parts, rideView.time); return }
    root.current.visible = snapshot.phase !== 'menu'
    root.current.position.set(rideView.x, rideView.y + .035, rideView.z)
    const dz = terrainHeight(rider.x, rider.z + .5, snapshot.map, snapshot.seed) - terrainHeight(rider.x, rider.z - .5, snapshot.map, snapshot.seed)
    const targetTilt = rider.grounded ? -Math.atan(dz) : -.13
    root.current.rotation.x += (targetTilt - root.current.rotation.x) * Math.min(1, delta * 15)
    root.current.rotation.y = rideView.heading
    root.current.rotation.z = rider.grounded ? -rideView.heading * .55 : 0
    rotation.current.rotation.set(rider.flip, rider.spin, rider.cork ? Math.sin(rider.cork * 7) * .55 : 0, 'YXZ')
    if (rider.crashTimer > 0) {
      rotation.current.rotation.set(rider.crashTimer * 7, rider.crashTimer * 4, Math.PI * .5)
      root.current.position.y += .15
    }
    poseParts(parts, rideView.time)
  })
  return <group ref={root}>
    <group ref={rotation} position-y={.8}>
      <group position-y={-.8} rotation-y={Math.PI}><primitive object={model} /></group>
    </group>
  </group>
}
