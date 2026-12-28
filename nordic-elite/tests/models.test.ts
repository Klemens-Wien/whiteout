import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { unpackModel } from '../src/render/unpackModel.ts'
import { packModel } from '../tools/packModel.ts'

describe('packed models', () => {
  for (const name of ['athlete_m', 'athlete_w', 'people', 'spruce_0']) it(`${name} comes back as the same model`, () => {
    const glb = readFileSync(`public/assets/models/${name}.glb`), p = packModel(glb), back = Buffer.from(unpackModel(p)), json = 20 + glb.readUInt32LE(12)
    expect(back.length).toBe(glb.length); expect(back.subarray(0, json).equals(glb.subarray(0, json))).toBe(true)
    let at = 0; for (const [start, floats, scale] of p.short) {
      expect(back.subarray(at, start).equals(glb.subarray(at, start))).toBe(true)
      let worst = 0; for (let i = 0; i < floats; i++) worst = Math.max(worst, Math.abs(back.readFloatLE(start + i * 4) - glb.readFloatLE(start + i * 4)))
      expect(worst).toBeLessThanOrEqual(scale * 0.51); at = start + floats * 4
    }
    expect(back.subarray(at).equals(glb.subarray(at))).toBe(true); expect(p.gz.length).toBeLessThan(glb.length * 0.95)
  })
})
