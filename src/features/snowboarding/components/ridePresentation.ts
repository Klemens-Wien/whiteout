import { gameStore } from './gameStore'
import { getCourse } from '../systems/courses'
import { TILE_X, TILE_Z } from '../systems/terrain'

export const rideView = { x: 0, y: 0, z: 0, originX: 0, originZ: 0, originY: 0, time: 0, heading: 0, speed: 0, airborne: false }

export function updateRideView(delta: number) {
  gameStore.tick(delta)
  const rider = gameStore.getRider(), previous = gameStore.getPreviousRider()
  const alpha = gameStore.getAlpha()
  const mix = (a: number, b: number) => a + (b - a) * alpha
  const menu = gameStore.getSnapshot().phase === 'menu'
  rideView.time += Math.min(delta, .05)
  rideView.originX = Math.floor(rider.x / TILE_X) * TILE_X
  rideView.originZ = Math.floor(rider.z / TILE_Z) * TILE_Z
  rideView.originY = -rideView.originZ * getCourse(gameStore.getSnapshot().map).slope
  rideView.x = menu ? 0 : mix(previous.x, rider.x) - rideView.originX
  rideView.y = menu ? 0 : mix(previous.y, rider.y) - rideView.originY
  rideView.z = menu ? 0 : mix(previous.z, rider.z) - rideView.originZ
  if (menu) { rideView.originX = 0; rideView.originZ = 0; rideView.originY = 0 }
  rideView.heading = mix(previous.heading, rider.heading)
  rideView.speed = rider.speed
  rideView.airborne = !rider.grounded
}
