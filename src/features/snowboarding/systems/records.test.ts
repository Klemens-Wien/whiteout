import { describe, expect, it } from 'vitest'
import { getCourse } from './courses'
import { recordRun, sanitizeRecords, sanitizeSettings } from './records'
import { createRider } from './simulation'

describe('saved records', () => {
  it('keeps the best score and fastest completed time without crediting unfinished medals', () => {
    const rider = createRider('alpine', 101)
    Object.assign(rider, { score: 12000, elapsed: 100, distance: 800, bestCombo: 3000 })
    const unfinished = recordRun({}, getCourse('alpine'), rider)
    expect(unfinished.alpine?.medal).toBe(0)
    expect(unfinished.alpine?.time).toBe(0)
    rider.lastEvent = { id: 1, kind: 'finish', text: '', points: 0 }
    const first = recordRun(unfinished, getCourse('alpine'), rider)
    expect(first.alpine?.medal).toBe(2)
    rider.score = 0
    rider.elapsed = 120
    const afterCrash = recordRun(first, getCourse('alpine'), rider)
    expect(afterCrash.alpine?.score).toBe(12000)
    expect(afterCrash.alpine?.time).toBe(100)
  })

  it('rejects corrupt values and clamps persisted volume', () => {
    expect(sanitizeSettings({ music: -50, sound: 10, assist: false }).music).toBe(0)
    expect(sanitizeSettings({ sound: 10 }).sound).toBe(1)
    expect(sanitizeSettings({ assist: false }).assist).toBe(false)
    expect(sanitizeRecords({ alpine: { score: Infinity, distance: -5, time: '1' } }).alpine?.score).toBe(0)
    expect(sanitizeRecords(null)).toEqual({})
  })
})
