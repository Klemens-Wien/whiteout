import { useFrame, useThree } from '@react-three/fiber'
import { useRef } from 'react'
import { DirectionalLight, Object3D, PerspectiveCamera, Vector3 } from 'three'
import { gameStore } from '../../features/snowboarding/components/gameStore'
import { rideView, updateRideView } from '../../features/snowboarding/components/ridePresentation'

export function MountainCamera() {
  const { camera } = useThree()
  const cameraPosition = useRef(new Vector3(32, 27, -42))
  const look = useRef(new Vector3()), origin = useRef(new Vector3()), lastMenu = useRef(true)
  useFrame((_, delta) => {
    updateRideView(delta)
    const snapshot = gameStore.getSnapshot(), rider = gameStore.getRider()
    const menu = snapshot.phase === 'menu'
    const shift = new Vector3(rideView.originX, rideView.originY, rideView.originZ).sub(origin.current)
    cameraPosition.current.sub(shift)
    origin.current.set(rideView.originX, rideView.originY, rideView.originZ)
    const target = menu ? new Vector3(34 + Math.sin(rideView.time * .055) * 10, 30, -42) : new Vector3(rideView.x - rider.vx * .045, rideView.y + 5.5, rideView.z - 11.8)
    const snap = menu !== lastMenu.current || Math.abs(cameraPosition.current.z - target.z) > 60
    cameraPosition.current.lerp(target, snap ? 1 : 1 - Math.exp(-Math.min(delta, .05) * (menu ? 1.5 : 7)))
    lastMenu.current = menu
    camera.position.copy(cameraPosition.current)
    look.current.set(menu ? -5 : rideView.x + rider.vx * .15, menu ? -31 : rideView.y - 1.4, menu ? 155 : rideView.z + 16)
    camera.lookAt(look.current)
    if (camera instanceof PerspectiveCamera) {
      const desired = menu ? 56 : 62 + Math.max(0, rider.speed - 30) * .42
      camera.fov += (desired - camera.fov) * Math.min(1, delta * 3)
      camera.updateProjectionMatrix()
    }
    if (rider.crashTimer > 1 && !snapshot.settings.reducedMotion) camera.rotateZ(Math.sin(rider.crashTimer * 22) * .024 * (rider.crashTimer - 1))
  }, -10)
  return null
}

export function FollowingSun({ color }: { color: string }) {
  const light = useRef<DirectionalLight>(null), target = useRef(new Object3D())
  useFrame(() => {
    if (!light.current) return
    light.current.position.set(rideView.x - 45, rideView.y + 80, rideView.z + 35)
    target.current.position.set(rideView.x, rideView.y, rideView.z + 30)
    target.current.updateMatrixWorld()
  })
  return <>
    <primitive object={target.current} />
    <directionalLight ref={light} target={target.current} color={color} intensity={2.8} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-70} shadow-camera-right={70} shadow-camera-top={80} shadow-camera-bottom={-80} shadow-camera-near={1} shadow-camera-far={230} shadow-bias={-.0003} shadow-normalBias={.12} />
  </>
}
