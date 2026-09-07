import { featuresNear, terrainHeight } from './terrain'
import type { InputState, RiderState } from './types'
import type { SimulationOptions } from './simulation'

export function halfpipeAirSteering(rider: RiderState, input: InputState, options: SimulationOptions) {
  if (rider.grounded || (input.boost && Math.abs(input.steer) > 0.75) || !options.assist) return null
  const pipe = featuresNear(rider.z, options.map, options.seed, rider.x).find(feature =>
    feature.kind === 'halfpipe' && rider.lastFeature.startsWith(`${feature.id}:`) &&
    rider.z >= feature.z && rider.z < feature.z + feature.length - 8,
  )
  if (!pipe) return null
  const direction = rider.lastFeature.endsWith(':-1') ? -1 : 1
  if ((rider.x - pipe.x) * direction < pipe.width * 0.15) return null
  const returnSpeed = Math.min(11, rider.speed * 0.3)
  return -direction * returnSpeed + input.steer * returnSpeed * 0.28
}

export function naturalTakeoff(rider: RiderState, options: SimulationOptions) {
  if (rider.speed < 17) return null
  const features = featuresNear(rider.z, options.map, options.seed, rider.x)
  const onFeature = features.some(feature => feature.kind !== 'rail' &&
    rider.z > feature.z - 2 && rider.z < feature.z + feature.length + 2 &&
    Math.abs(rider.x - feature.x) < feature.width * 0.6 + 12)
  if (onFeature) return null
  const horizon = 0.04
  const height = terrainHeight(rider.x, rider.z, options.map, options.seed)
  const behind = terrainHeight(rider.x - rider.vx * horizon, rider.z - rider.speed * horizon, options.map, options.seed)
  const ahead = terrainHeight(rider.x + rider.vx * horizon, rider.z + rider.speed * horizon, options.map, options.seed)
  const surfaceAcceleration = (ahead - 2 * height + behind) / (horizon * horizon)
  if (surfaceAcceleration > -17) return null
  return { height: height + 0.035, verticalSpeed: (height - behind) / horizon }
}
