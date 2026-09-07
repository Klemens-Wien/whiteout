import { getCourse } from './courses'
import { featuresNear, obstaclesNear, terrainHeight } from './terrain'
import { bankLanding, emitRideEvent, isLandingAligned, resetAirTricks, stepAirTricks } from './tricks'
import { halfpipeAirSteering, naturalTakeoff } from './simulationSurface'
import type { CourseFeature, InputState, MapId, RiderState } from './types'

export type SimulationOptions = { map: MapId; seed: number; assist: boolean }
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

export function emptyInput(): InputState {
  return { steer: 0, tuck: false, brake: false, jump: false, jumpReleased: false, boost: false, spin: 0, flip: 0, grab: 0, cork: false }
}

export function createRider(map: MapId, seed: number): RiderState {
  return {
    x: 0, y: terrainHeight(0, 0, map, seed), z: 0, vx: 0, vy: 0, speed: 14, heading: 0,
    grounded: true, charge: 0, spin: 0, flip: 0, grab: 0, cork: 0, airTime: 0, grind: 0,
    crashTimer: 0, invulnerable: 3, boost: 70, score: 0, pending: 0, multiplier: 1,
    comboTimer: 0, trickText: '', distance: 0, elapsed: 0, bestCombo: 0, totalTricks: 0,
    wipeouts: 0, lastFeature: '', airSpins: 0, airFlips: 0, grabs: 0,
    lastEvent: { id: 0, kind: 'jump', text: 'Find your line', points: 0 },
  }
}

function launch(rider: RiderState, verticalSpeed: number) {
  resetAirTricks(rider)
  rider.grounded = false
  rider.vy = verticalSpeed
  rider.charge = 0
  emitRideEvent(rider, 'jump', verticalSpeed > 15 ? 'Big air' : 'Air time')
}

export function wipeout(rider: RiderState, reason = 'WIPEOUT') {
  rider.score = 0
  rider.pending = 0
  rider.multiplier = 1
  rider.comboTimer = 0
  rider.crashTimer = 1.8
  rider.wipeouts += 1
  rider.grind = 0
  rider.grab = 0
  rider.charge = 0
  rider.boost = Math.max(25, rider.boost * 0.5)
  rider.trickText = reason
  emitRideEvent(rider, 'crash', reason)
}

function recover(rider: RiderState, options: SimulationOptions) {
  rider.x = options.map === 'infinite' ? rider.x : clamp(rider.x, -20, 20)
  rider.z += 9
  for (const obstacle of obstaclesNear(rider.x, rider.z, options.map, options.seed)) {
    if (Math.hypot(rider.x - obstacle.x, rider.z - obstacle.z) < obstacle.radius + 3) rider.x += obstacle.radius + 5
  }
  rider.y = terrainHeight(rider.x, rider.z, options.map, options.seed)
  rider.speed = 14
  rider.vx = 0
  rider.vy = 0
  rider.heading = 0
  rider.grounded = true
  rider.invulnerable = 3
  resetAirTricks(rider)
}

function stepCrash(rider: RiderState, options: SimulationOptions, dt: number) {
  rider.crashTimer = Math.max(0, rider.crashTimer - dt)
  rider.speed *= Math.exp(-1.8 * dt)
  rider.z += rider.speed * dt * 0.45
  rider.x += rider.vx * dt * 0.3
  rider.y = terrainHeight(rider.x, rider.z, options.map, options.seed) + Math.sin(rider.crashTimer * 9) * 0.25
  if (rider.crashTimer === 0) recover(rider, options)
}

function stepSpeed(rider: RiderState, input: InputState, dt: number) {
  const boosting = input.boost && rider.boost > 0 && !input.brake
  const target = input.brake ? 9 : boosting ? 47 : input.tuck ? 37 : 30
  const acceleration = boosting ? 14 : input.brake ? 24 : 7
  rider.speed += clamp(target - rider.speed, -acceleration * dt, acceleration * dt)
  rider.speed = Math.max(6, rider.speed - Math.abs(input.steer) * 0.5 * dt)
  rider.boost = clamp(rider.boost + (boosting ? -19 : rider.grounded ? 1.5 : 0.3) * dt, 0, 100)
}

function stepSteering(rider: RiderState, input: InputState, options: SimulationOptions, dt: number) {
  const response = rider.grounded ? 6.5 : 2.6
  const target = halfpipeAirSteering(rider, input, options) ?? clamp(input.steer, -1, 1) * rider.speed * (input.brake ? 0.85 : 0.58)
  rider.vx += (target - rider.vx) * (1 - Math.exp(-response * dt))
  rider.heading += (Math.atan2(rider.vx, rider.speed) - rider.heading) * (1 - Math.exp(-9 * dt))
}

function stepGround(rider: RiderState, input: InputState, options: SimulationOptions, dt: number) {
  rider.charge = input.jump ? Math.min(1, rider.charge + dt * 1.6) : input.jumpReleased ? rider.charge : 0
  if (!input.jumpReleased) return
  const slope = (terrainHeight(rider.x, rider.z + 0.4, options.map, options.seed) - rider.y) / 0.4
  launch(rider, 8.5 + rider.charge * 6 + Math.max(0, slope) * rider.speed * 0.5)
}

function rampLaunch(rider: RiderState, feature: CourseFeature, previousZ: number, options: SimulationOptions) {
  const lip = feature.z + feature.length
  if (previousZ >= lip || rider.z < lip || Math.abs(rider.x - feature.x) > feature.width * 0.48) return
  if (rider.lastFeature === feature.id) return
  rider.lastFeature = feature.id
  rider.y = Math.max(rider.y, terrainHeight(rider.x, lip - 0.06, options.map, options.seed))
  launch(rider, Math.min(27, 10 + rider.speed * 0.24 + feature.height * 0.7 + rider.charge * 4))
}

function halfpipeLaunch(rider: RiderState, feature: CourseFeature) {
  if (rider.z < feature.z + 4 || rider.z > feature.z + feature.length - 4) return
  const offset = rider.x - feature.x
  const side = Math.sign(offset)
  const id = `${feature.id}:${side}`
  if (Math.abs(offset) < feature.width * 0.43 || rider.vx * side < 4 || rider.lastFeature === id) return
  rider.lastFeature = id
  rider.vx *= 0.25
  launch(rider, 12 + rider.speed * 0.2 + rider.charge * 4)
}

function tryFeatureLaunch(rider: RiderState, previousZ: number, options: SimulationOptions) {
  for (const feature of featuresNear(rider.z, options.map, options.seed, rider.x)) {
    if (feature.kind === 'ramp') rampLaunch(rider, feature, previousZ, options)
    if (feature.kind === 'halfpipe') halfpipeLaunch(rider, feature)
    if (!rider.grounded) return
  }
}

function tryNaturalLaunch(rider: RiderState, options: SimulationOptions) {
  if (!rider.grounded) return
  const takeoff = naturalTakeoff(rider, options)
  if (!takeoff) return
  rider.y = takeoff.height
  launch(rider, takeoff.verticalSpeed)
}

function findRail(rider: RiderState, options: SimulationOptions) {
  return featuresNear(rider.z, options.map, options.seed, rider.x).find(feature =>
    feature.kind === 'rail' && rider.z >= feature.z && rider.z < feature.z + feature.length &&
    Math.abs(rider.x - feature.x) < Math.max(1.4, feature.width * 0.55),
  )
}

function stepRail(rider: RiderState, input: InputState, options: SimulationOptions, dt: number) {
  const rail = findRail(rider, options)
  if (rider.grind && (!rail || input.jumpReleased || Math.abs(input.steer) > 0.75)) {
    bankLanding(rider, true)
    rider.grind = 0
    launch(rider, 8 + rider.charge * 4)
    return false
  }
  if (!rail) return false
  const railY = terrainHeight(rail.x, rider.z, options.map, options.seed) + rail.height
  if (!rider.grind && (rider.grounded || rider.vy > 0 || Math.abs(rider.y - railY) > 1.25)) return false
  if (!rider.grind) {
    rider.grind = dt
    rider.grounded = false
    rider.spin = 0
    rider.flip = 0
    emitRideEvent(rider, 'grind', 'Boardslide')
  }
  rider.grind += dt
  rider.pending += 180 * dt
  rider.trickText = 'Boardslide'
  rider.x += (rail.x - rider.x) * Math.min(1, dt * 12)
  rider.y = railY
  rider.vx = 0
  rider.vy = 0
  return true
}

function land(rider: RiderState, options: SimulationOptions, height: number) {
  rider.y = height
  rider.grounded = true
  rider.vy = 0
  if (!isLandingAligned(rider, options.assist)) return wipeout(rider, 'OFF AXIS — SCORE LOST')
  bankLanding(rider)
}

function stepAir(rider: RiderState, input: InputState, options: SimulationOptions, dt: number) {
  stepAirTricks(rider, input, options.assist, dt)
  rider.vy -= 19 * dt
  rider.y += rider.vy * dt
  const height = terrainHeight(rider.x, rider.z, options.map, options.seed)
  if (rider.airTime > 0.08 && rider.y <= height) land(rider, options, height)
}

function checkObstacles(rider: RiderState, options: SimulationOptions) {
  if (rider.invulnerable > 0 || rider.crashTimer > 0) return
  const height = terrainHeight(rider.x, rider.z, options.map, options.seed)
  for (const obstacle of obstaclesNear(rider.x, rider.z, options.map, options.seed)) {
    const radius = obstacle.kind === 'tree' ? obstacle.radius * 0.65 : obstacle.radius
    if (Math.hypot(rider.x - obstacle.x, rider.z - obstacle.z) >= radius + 0.55) continue
    if (rider.y - height > (obstacle.kind === 'tree' ? 5 : 2.4) * obstacle.scale) continue
    wipeout(rider, obstacle.kind === 'tree' ? 'TREE STRIKE — SCORE LOST' : 'ROCK STRIKE — SCORE LOST')
    return
  }
}

function advanceTimers(rider: RiderState, dt: number) {
  rider.elapsed += dt
  rider.invulnerable = Math.max(0, rider.invulnerable - dt)
  if (rider.grounded && !rider.grind) rider.comboTimer = Math.max(0, rider.comboTimer - dt)
  if (rider.comboTimer === 0) rider.multiplier = 1
}

export function stepRider(rider: RiderState, input: InputState, options: SimulationOptions, dt: number) {
  if (rider.lastEvent.kind === 'finish') return
  advanceTimers(rider, dt)
  if (rider.crashTimer > 0) return stepCrash(rider, options, dt)
  stepSpeed(rider, input, dt)
  stepSteering(rider, input, options, dt)
  if (rider.grounded) {
    stepGround(rider, input, options, dt)
    tryNaturalLaunch(rider, options)
  }
  const previousZ = rider.z
  rider.x += rider.vx * dt
  rider.z += rider.speed * dt
  rider.distance = Math.max(rider.distance, rider.z)
  if (rider.grounded) {
    rider.y = terrainHeight(rider.x, rider.z, options.map, options.seed)
    tryFeatureLaunch(rider, previousZ, options)
  }
  if (!stepRail(rider, input, options, dt) && !rider.grounded) stepAir(rider, input, options, dt)
  checkObstacles(rider, options)
  const course = getCourse(options.map)
  if (course.length > 0 && rider.distance >= course.length && !rider.crashTimer) {
    if (rider.pending > 0 && isLandingAligned(rider, options.assist)) bankLanding(rider, rider.grind > 0)
    emitRideEvent(rider, 'finish', 'RUN COMPLETE', rider.score)
  }
}
