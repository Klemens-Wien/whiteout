import type { CoursePoint, CourseSpec } from '../sim/course.ts'
import type { HillSpec } from '../sim/hill.ts'
import { withWeather, type ClimateWeather, type Conditions } from '../sim/wind.ts'
import { clamp } from '../sim/math.ts'
import { makeRng, type Rng } from '../sim/rng.ts'
import { HILLS } from './hills.ts'
import { REAL_VENUES, type RealInfo } from './realvenues.ts'

export type TowerStyle = 'concrete' | 'steel' | 'natural' | 'wood' | 'arch' | 'twin'
export interface VenueHill extends HillSpec { tower: TowerStyle; offsetX: number; tag: string }
export interface VenueLook {
  mountains: 'alps' | 'fjell' | 'mid' | 'karst'
  mountainScale: number; mountainRot: number; mountainLift: number
  roughness: number            // amplitude of the near terrain, metres
  treeline: number             // height above the stadium where forest ends
  forest: number               // 0..1 density
  birch: number                // share of birches
  lake: boolean
  sunAz: number; sunEl: number // degrees, azimuth relative to +z (valley side)
  rock: string
  accent: string
  village: number
  /** snow on the trees, 0..1 */
  laden?: number
}
export interface Venue {
  id: string; name: string; place: string; nation: string; blurb: string
  altitude: number
  climate: { temp: number; tempSd: number; wind: number; gust: number; p: Record<ClimateWeather, number> }
  hills: VenueHill[]
  courses: CourseSpec[]        // [0] World Cup loop 2.5 km, [1] stadium loop 0.75 km
  look: VenueLook
  /** set for places that exist: figures, origins and day of the year for the sun */
  real?: RealInfo
}

const hill = (base: string, name: string, tag: string, tower: TowerStyle, offsetX: number, o: Partial<HillSpec> = {}): VenueHill =>
  ({ ...HILLS[base]!, ...o, name, tag, tower, offsetX })

/** Every loop starts on the stadium straight (0,40) heading +x. The box |x|<190, 60<z<200 belongs to the stadium loop. */
const stadium = (rise: number, twist: number): CoursePoint[] => [
  [0, 40, 0], [70, 41, 0], [135, 38, 0.4], [178, 62, 2.2], [172, 112, rise * 0.7], [118, 138 + twist, rise], [62, 122, rise * 0.72],
  [8, 146 + twist, rise * 0.55], [-58, 158, rise * 0.8], [-118, 128, rise * 0.45], [-138, 82, 1], [-108, 48, 0.1], [-52, 40, 0],
]
const loop = (id: string, name: string, points: CoursePoint[], names: [number, string][], width = 7.5): CourseSpec =>
  ({ id, name, length: 2500, width, points, sections: names.map(([at, n]) => ({ at, name: n })) })
const sprint = (id: string, rise: number, twist = 0): CourseSpec =>
  ({ id: id + '-s', name: 'Stadionrunde', length: 750, width: 8, points: stadium(rise, twist), sections: [{ at: 0, name: 'Stadion' }, { at: 0.2, name: 'Welle' }, { at: 0.5, name: 'Gegengerade' }, { at: 0.8, name: 'Zielkurve' }] })

/** Invented places, home of the junior, national and Continental Cup events. */
export const HOME_VENUES: Venue[] = [
  {
    id: 'adlerjoch', name: 'Adlerjoch-Arena', place: 'Sankt Veitlach', nation: 'AUT', altitude: 1240,
    blurb: 'Kalkwände über dem Stadion, ein Betonturm wie ein Messer und die steilsten Anstiege der Serie.',
    climate: { temp: -5, tempSd: 3.5, wind: 0.2, gust: 0.7, p: { sun: 0.45, cloud: 0.25, snow: 0.18, fog: 0.04, night: 0.08 } },
    hills: [hill('k120', 'Adlerjoch-Schanze', 'Großschanze', 'concrete', 0), hill('k90', 'Kleine Adler', 'Normalschanze', 'steel', -96, { k: 95, hs: 106 })],
    courses: [loop('adlerjoch-l', 'Adlerrunde', [
      [0, 40, 0], [90, 42, 0], [172, 28, 1.5], [222, -26, 8], [246, -96, 19], [292, -150, 30], [356, -132, 37], [380, -60, 38], [346, 14, 29], [372, 88, 21], [438, 142, 22], [458, 222, 30],
      [398, 286, 32], [314, 278, 23], [252, 226, 13], [190, 240, 11], [118, 296, 19], [36, 318, 23], [-54, 296, 16], [-116, 226, 8], [-176, 176, 9], [-240, 116, 13], [-258, 56, 7.5], [-206, 24, 1.6], [-120, 38, 0],
    ], [[0, 'Stadion'], [0.07, 'Adlerwand'], [0.26, 'Hochpunkt'], [0.31, 'Schussfahrt'], [0.4, 'Waldstufe'], [0.52, 'S-Kurven'], [0.62, 'Sägewerk'], [0.76, 'Almboden'], [0.9, 'Zielkurve']]), sprint('adlerjoch', 6)],
    look: { mountains: 'alps', mountainScale: 1, mountainRot: 0.4, mountainLift: 60, roughness: 16, treeline: 330, forest: 0.8, birch: 0.05, lake: false, sunAz: 62, sunEl: 25, rock: '#8b8781', accent: '#b3202c', village: 26 },
  },
  {
    id: 'skarvdal', name: 'Storåsen Skianlegg', place: 'Skarvdal', nation: 'NOR', altitude: 420,
    blurb: 'Tiefe Sonne, weite Fjellrücken, eine in den Hang gelegte Naturschanze und lange, ehrliche Anstiege.',
    climate: { temp: -8, tempSd: 4.5, wind: 0.1, gust: 0.9, p: { sun: 0.38, cloud: 0.24, snow: 0.2, fog: 0.05, night: 0.13 } },
    hills: [hill('k120', 'Storåsbakken', 'Großschanze', 'natural', 0, { k: 123, hs: 138, gamma: 34, alpha: 10.8, s: 2.9, hn: 0.568, r1: 100 }), hill('k90', 'Midtåsbakken', 'Normalschanze', 'natural', -92, { k: 92, hs: 102, hn: 0.555 })],
    courses: [loop('skarvdal-l', 'Storåsløypa', [
      [0, 40, 0], [92, 41, 0], [186, 40, 1], [272, 18, 5], [352, -30, 13], [430, -72, 23], [512, -84, 32], [566, -34, 35], [548, 44, 30], [492, 104, 20], [500, 176, 13], [446, 246, 13],
      [360, 262, 19], [282, 306, 27], [196, 298, 27], [118, 252, 17], [36, 262, 10], [-46, 304, 12], [-134, 290, 17], [-196, 228, 12], [-226, 152, 7], [-262, 88, 6], [-240, 36, 2], [-150, 36, 0],
    ], [[0, 'Stadion'], [0.09, 'Langer Anstieg'], [0.3, 'Fjellkante'], [0.34, 'Utforkjøring'], [0.47, 'Birkenhain'], [0.58, 'Kammweg'], [0.66, 'Senke'], [0.78, 'Bekkedalen'], [0.92, 'Zielkurve']]), sprint('skarvdal', 4.5, 8)],
    look: { mountains: 'fjell', mountainScale: 1.1, mountainRot: 1.9, mountainLift: 20, roughness: 13, treeline: 210, forest: 0.62, birch: 0.35, lake: false, sunAz: 62, sunEl: 11, rock: '#6c6a68', accent: '#1d4f8f', village: 14 },
  },
  {
    id: 'oberwaldau', name: 'Tannbach-Schanzen', place: 'Oberwaldau', nation: 'GER', altitude: 860,
    blurb: 'Dichter Fichtenwald bis an die Bande, enge Kurven und ein Publikum, das bei jedem Wetter kommt.',
    climate: { temp: -1.5, tempSd: 3, wind: -0.2, gust: 0.8, p: { sun: 0.24, cloud: 0.34, snow: 0.22, fog: 0.12, night: 0.08 } },
    hills: [hill('k90', 'Tannbachschanze', 'Normalschanze', 'steel', 0, { k: 98, hs: 108, hn: 0.565, s: 2.5 }), hill('k70', 'Jugendschanze', 'Mittelschanze', 'wood', -84)],
    courses: [loop('oberwaldau-l', 'Tannbachrunde', [
      [0, 40, 0], [88, 42, 0], [168, 34, 1], [214, -8, 5], [204, -70, 12], [250, -112, 19], [306, -82, 20], [298, -20, 14], [342, 30, 11], [404, 14, 17], [446, 62, 21], [418, 130, 15], [354, 158, 9],
      [342, 226, 13], [398, 280, 19], [352, 340, 21], [272, 318, 14], [224, 252, 8], [150, 236, 7], [96, 288, 13], [22, 270, 16], [-22, 214, 10], [-96, 224, 8], [-158, 268, 14], [-226, 232, 14], [-216, 162, 7], [-252, 104, 6], [-224, 44, 1.6], [-128, 38, 0],
    ], [[0, 'Stadion'], [0.08, 'Tannenstich'], [0.22, 'Hohlweg'], [0.32, 'Haarnadel'], [0.42, 'Schneise'], [0.56, 'Köhlerbogen'], [0.68, 'Waldwelle'], [0.82, 'Bachgrund'], [0.93, 'Zielkurve']], 7), sprint('oberwaldau', 5, -6)],
    look: { mountains: 'mid', mountainScale: 0.9, mountainRot: 3.1, mountainLift: -10, roughness: 15, treeline: 900, forest: 1, birch: 0.08, lake: false, sunAz: -58, sunEl: 21, rock: '#746f66', accent: '#d9a521', village: 34 },
  },
  {
    id: 'lumivaara', name: 'Lumivaara Stadion', place: 'Kaukolahti', nation: 'FIN', altitude: 160,
    blurb: 'Blaue Stunde, Flutlicht und ein zugefrorener See. Die Strecke ist flach, also entscheidet das Tempo.',
    climate: { temp: -13, tempSd: 5, wind: 0.3, gust: 1.0, p: { sun: 0.18, cloud: 0.2, snow: 0.2, fog: 0.04, night: 0.38 } },
    hills: [hill('k120', 'Lumivaaran suurmäki', 'Großschanze', 'arch', 0, { k: 116, hs: 129, gamma: 35, alpha: 11, hn: 0.57 }), hill('k70', 'Pikkumäki', 'Mittelschanze', 'steel', -88, { k: 72, hs: 80, s: 2 })],
    courses: [loop('lumivaara-l', 'Järvikierros', [
      [0, 40, 0], [100, 41, 0], [204, 42, 0.5], [306, 52, 2], [396, 88, 4], [470, 150, 3], [512, 236, 5], [482, 322, 8], [398, 366, 8], [304, 352, 5], [214, 372, 2.5], [122, 408, 4], [26, 396, 6],
      [-62, 350, 5], [-146, 322, 2.5], [-226, 280, 4], [-288, 214, 7], [-302, 134, 6], [-268, 66, 2.5], [-180, 38, 0.2],
    ], [[0, 'Stadion'], [0.12, 'Seegerade'], [0.26, 'Uferkurve'], [0.42, 'Moor'], [0.55, 'Lange Gerade'], [0.7, 'Kiefernrücken'], [0.86, 'Hafenbogen'], [0.94, 'Zielkurve']], 8), sprint('lumivaara', 3)],
    look: { mountains: 'mid', mountainScale: 0.45, mountainRot: 5, mountainLift: -26, roughness: 6, treeline: 900, forest: 0.86, birch: 0.3, lake: true, sunAz: 40, sunEl: 5, rock: '#6a6b6c', accent: '#2f6fb5', village: 18 },
  },
  {
    id: 'planjava', name: 'Planjava', place: 'Jezerska Dolina', nation: 'SLO', altitude: 940,
    blurb: 'Die größte Schanze im Kontinentalcup. 140 Meter K-Punkt, Karstwände auf beiden Seiten, Wind im Tal.',
    climate: { temp: -3, tempSd: 3.2, wind: 0.5, gust: 1.1, p: { sun: 0.44, cloud: 0.26, snow: 0.16, fog: 0.06, night: 0.08 } },
    hills: [hill('k140', 'Velikanka', 'Großschanze', 'twin', 0), hill('k90', 'Srednja', 'Normalschanze', 'natural', -104, { hn: 0.558 })],
    courses: [loop('planjava-l', 'Dolinska proga', [
      [0, 40, 0], [94, 42, 0], [180, 26, 2], [248, -24, 9], [330, -44, 17], [398, 4, 21], [384, 78, 17], [440, 134, 13], [520, 160, 18], [544, 236, 26], [484, 292, 29], [402, 278, 21], [346, 330, 12],
      [262, 356, 8], [178, 326, 12], [104, 356, 20], [18, 366, 24], [-62, 324, 17], [-98, 250, 8], [-176, 222, 7], [-250, 190, 12], [-290, 122, 12], [-262, 58, 5], [-176, 34, 0.4],
    ], [[0, 'Stadion'], [0.1, 'Klanec'], [0.24, 'Waldrücken'], [0.34, 'Karstmulde'], [0.44, 'Doppelstich'], [0.54, 'Spust'], [0.68, 'Zweiter Anstieg'], [0.78, 'Schneckenkurve'], [0.93, 'Zielkurve']]), sprint('planjava', 5.5, 4)],
    look: { mountains: 'karst', mountainScale: 1.05, mountainRot: 2.4, mountainLift: 50, roughness: 15, treeline: 420, forest: 0.85, birch: 0.1, lake: false, sunAz: -72, sunEl: 27, rock: '#9a958c', accent: '#1f7a5a', village: 12 },
  },
  {
    id: 'yukigamine', name: 'Yukigamine Park', place: 'Kitanosawa', nation: 'JPN', altitude: 380,
    blurb: 'Pulverschnee ohne Ende, Birken im Flutlicht und Seitenwind vom Meer. Hier gewinnt, wer ruhig bleibt.',
    climate: { temp: -6, tempSd: 3, wind: 0, gust: 1.2, p: { sun: 0.2, cloud: 0.22, snow: 0.38, fog: 0.05, night: 0.15 } },
    hills: [hill('k120', 'Yukigamine Large', 'Großschanze', 'concrete', 0, { k: 125, hs: 140, gamma: 35, alpha: 11, r1: 98, hn: 0.575, s: 3 }), hill('k90', 'Yukigamine Normal', 'Normalschanze', 'steel', -94, { gamma: 34.5 })],
    courses: [loop('yukigamine-l', 'Kitanosawa-Runde', [
      [0, 40, 0], [90, 41, 0], [176, 36, 1], [240, 0, 6], [300, -52, 15], [374, -58, 24], [416, 4, 26], [380, 72, 19], [320, 122, 12], [334, 196, 10], [408, 236, 16], [420, 312, 23], [346, 352, 23],
      [264, 322, 15], [204, 256, 9], [130, 244, 8], [66, 292, 14], [-14, 316, 20], [-92, 290, 18], [-128, 224, 10], [-200, 200, 8], [-262, 148, 10], [-268, 78, 6], [-206, 32, 1], [-116, 38, 0],
    ], [[0, 'Stadion'], [0.09, 'Kitazaka'], [0.23, 'Plateau'], [0.28, 'Pulverhang'], [0.4, 'Birkenallee'], [0.5, 'Zweiter Stich'], [0.62, 'Talfahrt'], [0.75, 'Nordbogen'], [0.92, 'Zielkurve']]), sprint('yukigamine', 5, 2)],
    look: { mountains: 'fjell', mountainScale: 0.8, mountainRot: 4.2, mountainLift: 0, roughness: 12, treeline: 380, forest: 0.7, birch: 0.6, lake: false, sunAz: 78, sunEl: 18, rock: '#5f5e60', accent: '#c4353a', village: 30 },
  },
]
export { REAL_VENUES }
export const VENUES: Venue[] = [...REAL_VENUES, ...HOME_VENUES]
export const venueById = (id: string) => VENUES.find((v) => v.id === id) ?? VENUES[0]!

/** Seeded competition day: weather, temperature, wind and snow follow the climate of the venue. */
export function rollConditions(v: Venue, seed: number, night?: boolean): Conditions {
  const r = makeRng(seed ^ 0x33c9)
  let q = r.next(), weather: Conditions['weather'] = 'sun'
  for (const [k, p] of Object.entries(v.climate.p) as [ClimateWeather, number][]) { if (q < p) { weather = k; break } q -= p }
  if (night) weather = 'night'
  const tempC = Math.round(clamp(r.gauss(v.climate.temp + (weather === 'night' ? -3 : weather === 'snow' ? 1 : 0), v.climate.tempSd), -24, 6))
  const gust = clamp(r.gauss(v.climate.gust, 0.25) * (weather === 'fog' ? 0.5 : 1), 0.2, 2)
  const snow = weather === 'snow' ? 'fresh' : tempC > 0 ? 'wet' : tempC < -9 ? 'cold' : 'packed'
  return refine({ tempC, altitude: v.altitude, wind: { mean: clamp(r.gauss(v.climate.wind, 0.5), -1.6, 1.8), gust, cross: r.range(-1, 1) * gust * 0.8 }, snow, ...timeOfDay(weather, r.pick([11, 12, 13, 14, 15]), makeRng(seed ^ 0x51f3).next()) }, makeRng(seed ^ 0x2f71))
}
/** Seeded finer weather: some clear days get clouds, some grey ones strong wind, some snowy ones a storm. */
function refine(c: Conditions, r: Rng): Conditions {
  const q = r.next(); if (c.weather === 'sun' && c.hour > 9 && q < 0.4) return withWeather(c, 'bright')
  if (c.weather === 'cloud' && q < 0.2 + 0.3 * c.wind.gust) return withWeather(c, 'wind')
  return c.weather === 'snow' && q < 0.35 ? withWeather(c, 'storm') : c
}
/** Looks of the day. They change light and clouds only, never the sport. */
function timeOfDay(weather: Conditions['weather'], hour: number, q: number): Pick<Conditions, 'weather' | 'hour'> {
  if (weather === 'night') return { weather, hour: 19 }
  if (weather === 'sun' && q < 0.3) return { weather: 'dusk', hour: 16 }
  if (weather === 'sun' && q < 0.5) return { weather, hour: 9 }
  return { weather: weather === 'snow' && q < 0.4 ? 'flurry' : weather, hour }
}
