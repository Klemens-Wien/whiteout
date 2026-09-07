import { sanitizeRecords, sanitizeSettings } from '../systems/records'
import type { Records, Settings } from '../systems/types'

const STORAGE_KEY = 'whiteout-v1'

export function loadProgress(): { settings: Settings; records: Records } {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
    if (!data || typeof data !== 'object') throw new Error('Invalid saved progress')
    const saved = data as { settings?: unknown; records?: unknown }
    return { settings: sanitizeSettings(saved.settings), records: sanitizeRecords(saved.records) }
  } catch {
    return { settings: sanitizeSettings(undefined), records: {} }
  }
}

export function saveProgress(settings: Settings, records: Records) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ settings, records }))
  } catch {
    // Private browsing and full storage must not prevent a run from continuing.
  }
}
