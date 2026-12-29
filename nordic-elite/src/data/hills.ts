import { meterValueFor, type HillSpec } from '../sim/hill.ts'

const mk = (h: Omit<HillSpec, 'meterValue'>): HillSpec => ({ ...h, meterValue: meterValueFor(h.k) })

/** Hill records. Geometry follows FIS certificate ranges; compensation factors come from `npm run balance`. */
export const HILLS: Record<string, HillSpec> = {
  k70: mk({ id: 'k70', name: 'K70', k: 70, hs: 77, gamma: 33, alpha: 9.5, t: 5.6, r1: 66, e: 83, s: 1.9, hn: 0.535, beta0: 5.2, betaP: 35.5, betaK: 33, betaL: 30.2, rL: 190, r2: 78, outrun: 80, outrunRise: 2, gates: 31, gateStep: 0.6, baseGate: 19, windHead: 4.3, windTail: 4.5, gateFactor: 4.9, trackWidth: 16 }),
  k90: mk({ id: 'k90', name: 'K90', k: 90, hs: 100, gamma: 35, alpha: 10.5, t: 6.2, r1: 85, e: 96.5, s: 2.3, hn: 0.56, beta0: 6, betaP: 37, betaK: 34.2, betaL: 31, rL: 245, r2: 95, outrun: 95, outrunRise: 2.5, gates: 35, gateStep: 0.55, baseGate: 20, windHead: 5.6, windTail: 5.8, gateFactor: 5.6, trackWidth: 19 }),
  k120: mk({ id: 'k120', name: 'K120', k: 120, hs: 134, gamma: 35, alpha: 11, t: 6.7, r1: 104, e: 114.5, s: 3.1, hn: 0.573, beta0: 6.6, betaP: 37.4, betaK: 34.6, betaL: 31.4, rL: 330, r2: 116, outrun: 110, outrunRise: 3, gates: 37, gateStep: 0.5, baseGate: 20, windHead: 7.2, windTail: 7.9, gateFactor: 5.4, trackWidth: 23 }),
  k140: mk({ id: 'k140', name: 'K140', k: 140, hs: 156, gamma: 36, alpha: 11.4, t: 7, r1: 118, e: 124.5, s: 3.4, hn: 0.582, beta0: 7.2, betaP: 37.8, betaK: 35, betaL: 31.6, rL: 400, r2: 130, outrun: 125, outrunRise: 3, gates: 39, gateStep: 0.5, baseGate: 21, windHead: 9.0, windTail: 9.8, gateFactor: 7.0, trackWidth: 26 }),
  k200: mk({ id: 'k200', name: 'K200', k: 200, hs: 235, gamma: 35.3, alpha: 11.3, t: 8, r1: 107, e: 146, s: 3.5, hn: 0.602, beta0: 3, betaP: 37.2, betaK: 33.5, betaL: 29.4, rL: 490, r2: 105, outrun: 125, outrunRise: 0, gates: 45, gateStep: 0.67, baseGate: 20, windHead: 8, windTail: 8, gateFactor: 5, trackWidth: 36, cushion: 1.14 }),
}
