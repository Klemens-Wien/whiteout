import { advanceFixedStep, createFixedStepState } from '../../../shared/lib/simulation/fixedStep'
import { getCourse } from '../systems/courses'
import { recordRun, sanitizeSettings } from '../systems/records'
import { createRider, emptyInput, stepRider } from '../systems/simulation'
import type { GameSnapshot, InputState, MapId, Phase, RiderState, Settings } from '../systems/types'
import { gameAudio } from './audioEngine'
import { loadProgress, saveProgress } from './storePersistence'

const STEP = 1 / 60
const listeners = new Set<() => void>()
const saved = loadProgress()
let phase: Phase = 'menu'
let map: MapId = 'alpine'
let seed = getCourse(map).seed
let rider = createRider(map, seed)
let previous = { ...rider }
let settings = saved.settings
let records = saved.records
let clock = createFixedStepState()
let publishTime = 0
let saveTime = 0
let revision = 0
const pendingReleases = new Set<string>()
let inputSampler: (() => void) | null = null
let sources: Record<string, InputState> = { touch: emptyInput() }

function makeSnapshot(): GameSnapshot {
  const recordCopy = Object.fromEntries(Object.entries(records).map(([key, value]) => [key, Object.freeze({ ...value })]))
  return Object.freeze({
    phase, map, seed, revision,
    rider: Object.freeze({ ...rider, lastEvent: Object.freeze({ ...rider.lastEvent }) }),
    settings: Object.freeze({ ...settings }), records: Object.freeze(recordCopy),
  })
}

let snapshot = makeSnapshot()

function publish() {
  revision += 1
  snapshot = makeSnapshot()
  listeners.forEach(listener => listener())
}

function combinedInput(): InputState {
  const input = emptyInput()
  for (const source of Object.values(sources)) {
    input.steer += source.steer
    input.spin += source.spin
    input.flip += source.flip
    input.tuck ||= source.tuck
    input.brake ||= source.brake
    input.jump ||= source.jump
    input.boost ||= source.boost
    input.cork ||= source.cork
    input.grab = source.grab || input.grab
  }
  input.steer = Math.max(-1, Math.min(1, input.steer))
  input.spin = Math.max(-1, Math.min(1, input.spin))
  input.flip = Math.max(-1, Math.min(1, input.flip))
  input.jumpReleased = pendingReleases.size > 0
  return input
}

function persistRun() {
  records = recordRun(records, getCourse(map), rider)
  saveProgress(settings, records)
}

function clearInput() {
  sources = { touch: emptyInput() }
  pendingReleases.clear()
}

function resetClock() {
  clock = createFixedStepState()
  previous = { ...rider }
  publishTime = 0
  clearInput()
}

function tickOnce() {
  previous = { ...rider }
  const input = combinedInput()
  pendingReleases.clear()
  stepRider(rider, input, { map, seed, assist: settings.assist }, STEP)
  gameAudio.update(rider, input)
  publishTime += STEP
  saveTime += STEP
  if (saveTime >= 10) { saveTime -= 10; persistRun() }
  if (rider.lastEvent.kind === 'finish') {
    phase = 'finished'
    clearInput()
    gameAudio.finish()
    persistRun()
    publish()
  }
}

export const gameStore = {
  getSnapshot: () => snapshot,
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  },
  getRider: () => rider,
  getPreviousRider: () => previous,
  getAlpha: () => phase === 'playing' ? Math.max(0, Math.min(1, clock.accumulatorMs / (STEP * 1000))) : 1,
  start(nextMap: MapId, nextSeed?: number) {
    if (phase !== 'menu') persistRun()
    map = nextMap
    seed = Number.isFinite(nextSeed) ? Math.abs(Math.floor(nextSeed!)) % 2147483647 : getCourse(map).seed
    rider = createRider(map, seed)
    phase = 'playing'
    saveTime = 0
    resetClock()
    gameAudio.start(settings)
    publish()
  },
  pause() {
    if (phase !== 'playing') return
    phase = 'paused'
    clearInput()
    gameAudio.pause()
    publish()
  },
  resume() {
    if (phase !== 'paused') return
    resetClock()
    phase = 'playing'
    gameAudio.start(settings)
    publish()
  },
  restart() { gameStore.start(map, seed) },
  menu() {
    if (phase !== 'menu') persistRun()
    phase = 'menu'
    clearInput()
    gameAudio.pause()
    publish()
  },
  updateSettings(partial: Partial<Settings>) {
    settings = sanitizeSettings({ ...settings, ...partial })
    gameAudio.settings(settings)
    saveProgress(settings, records)
    publish()
  },
  setInput(partial: Partial<InputState>) { gameStore.setSourceInput('touch', partial) },
  setSourceInput(source: string, partial: Partial<InputState>) {
    const wasJumping = combinedInput().jump
    sources[source] = { ...(sources[source] ?? emptyInput()), ...partial, jumpReleased: false }
    if (!combinedInput().jump && (wasJumping || partial.jumpReleased)) pendingReleases.add(source)
  },
  cancelSourceInput(source: string) {
    delete sources[source]
    pendingReleases.delete(source)
  },
  clearInput,
  registerInputSampler(sampler: () => void) {
    inputSampler = sampler
    return () => { if (inputSampler === sampler) inputSampler = null }
  },
  tick(seconds: number) {
    if (phase !== 'playing') return
    inputSampler?.()
    const advance = advanceFixedStep(clock, seconds * 1000, { stepHz: 60, maxCatchUpSteps: 8, driftFreezeMs: 300 }, typeof document !== 'undefined' && document.hidden)
    clock = advance.state
    if (clock.frozen) return gameStore.pause()
    for (let index = 0; index < advance.steps && phase === 'playing'; index++) tickOnce()
    if (publishTime >= 0.05 && phase === 'playing') {
      publishTime %= 0.05
      publish()
    }
  },
}

if (import.meta.env.DEV && typeof window !== 'undefined') {
  Object.defineProperty(window, '__WHITEOUT', { configurable: true, value: {
    snapshot: () => ({ ...rider, map, seed, phase }),
    start: (nextMap: MapId, nextSeed?: number) => gameStore.start(nextMap, nextSeed),
    input: (input: Partial<InputState>) => gameStore.setInput(input),
    patch: (patch: Partial<RiderState>) => { Object.assign(rider, patch); previous = { ...rider }; publish() },
    pause: () => gameStore.pause(),
    resume: () => gameStore.resume(),
    step: (count: number, input: Partial<InputState> = {}) => {
      for (let tick = 0; tick < Math.min(36000, count); tick++) stepRider(rider, { ...emptyInput(), ...input }, { map, seed, assist: settings.assist }, STEP)
      previous = { ...rider }
      publish()
      return { ...rider }
    },
  } })
}
