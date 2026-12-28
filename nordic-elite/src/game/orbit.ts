import * as THREE from 'three'

const UP = new THREE.Vector3(0, 1, 0)
const MAX_YAW = 1.5

/** Turns a camera position and its target around the athlete, for looking around. `look` is -1..1. */
export function orbit(position: THREE.Vector3, target: THREE.Vector3, centre: THREE.Vector3, look: number) {
  if (Math.abs(look) < 0.01) return
  for (const point of [position, target]) point.sub(centre).applyAxisAngle(UP, -look * MAX_YAW).add(centre)
}
