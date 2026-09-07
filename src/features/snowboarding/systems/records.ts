import type { Course, MapId, RecordEntry, Records, RiderState, Settings } from './types'

export const DEFAULT_SETTINGS: Settings = { music: 0.35, sound: 0.7, quality: 'high', reducedMotion: false, assist: true }
const maps: MapId[] = ['alpine', 'bluehour', 'blackdiamond', 'infinite']
const nonnegative = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0

export function sanitizeSettings(value: unknown): Settings {
  if (!value || typeof value !== 'object') return { ...DEFAULT_SETTINGS }
  const data = value as Partial<Settings>
  return {
    music: typeof data.music === 'number' ? Math.min(1, nonnegative(data.music)) : DEFAULT_SETTINGS.music,
    sound: typeof data.sound === 'number' ? Math.min(1, nonnegative(data.sound)) : DEFAULT_SETTINGS.sound,
    quality: data.quality === 'performance' ? 'performance' : 'high',
    reducedMotion: data.reducedMotion === true,
    assist: data.assist !== false,
  }
}

export function sanitizeRecords(value: unknown): Records {
  if (!value || typeof value !== 'object') return {}
  const entries = value as Partial<Record<MapId, Partial<RecordEntry>>>
  const records: Records = {}
  for (const map of maps) {
    const entry = entries[map]
    if (!entry || typeof entry !== 'object') continue
    records[map] = {
      score: nonnegative(entry.score), distance: nonnegative(entry.distance),
      bestCombo: nonnegative(entry.bestCombo), time: nonnegative(entry.time),
      medal: Math.min(3, Math.floor(nonnegative(entry.medal))),
    }
  }
  return records
}

export function recordRun(records: Records, course: Course, rider: RiderState): Records {
  const previous = records[course.id]
  const finished = rider.lastEvent.kind === 'finish' && course.length > 0
  const medal = course.targets.reduce((earned, target) => earned + (rider.score >= target ? 1 : 0), 0)
  const time = finished ? Math.min(previous?.time || Infinity, rider.elapsed) : previous?.time ?? 0
  return {
    ...records,
    [course.id]: {
      score: Math.max(previous?.score ?? 0, rider.score),
      distance: Math.max(previous?.distance ?? 0, rider.distance),
      bestCombo: Math.max(previous?.bestCombo ?? 0, rider.bestCombo),
      time,
      medal: Math.max(previous?.medal ?? 0, finished ? medal : 0),
    },
  }
}
