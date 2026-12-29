import type { TowerStyle } from '../../../data/venues.ts'

export type Body = 'box' | 'truss' | 'trough' | 'timber'
export type PierKind = 'blade' | 'columns' | 'vee' | 'lattice' | 'frame'
export type TowerKind = 'slabs' | 'core' | 'cores' | 'lattice' | 'lodge' | 'mast' | 'portal' | 'shaft' | 'flank' | 'hood' | 'open' | 'fork' | 'crown' | 'tray' | 'bridge'
export type JudgesKind = 'steps' | 'glass' | 'cantilever' | 'chalet' | 'ribbon' | 'slant' | 'slate' | 'stilts' | 'cube' | 'perch' | 'crate' | 'wedge' | 'shingle'
export type StandKind = 'bowl' | 'steel' | 'roof'
/** Wall material: colour and surface kind of the structure material (2 concrete, 4 ribbed metal, 5 slats, 6 flat panels, 7 shingles, 1 boards). */
export interface Cladding { wall: string; kind: number; frame: string; roof: string }
/** How one venue builds. Every place has its own combination, docs/VENUES.md says what is documented and what is our reading. */
export interface HillDesign {
  sign: string; signPaint: [ink: string, ground: string]
  /** The name also stands on the side wall of the take-off table. */
  tableName?: true
  body: Body; skin: string
  parapet: { kind: 'panel' | 'glass' | 'net' | 'slats'; color: string }
  piers: PierKind; pierAt: number[]; pierColor: string
  tower: TowerKind; clad: Cladding
  /** incline runs beside the in-run, slope beside the landing. */
  lift: 'incline' | 'slope' | 'gondola' | 'chair' | 'none'; /** Distance of the slope lift from the prepared snow. */ liftOut: number
  /** judgesAt = place along the slope as a share of the K-point, distance from the prepared snow. judgesOn 'outer': two hills side by side share the tower of the smaller one. */
  judges: JudgesKind; judgesClad: Cladding; judgesAt: [share: number, out: number]; judgesOn: 'each' | 'outer'; /** Single hill with the tower on the athlete's right. */ judgesRight?: true
  /** Rows of benches on the hillside next to the landing slope: on the side of the tower, on the other one, on both. */
  benches: 'none' | 'tower' | 'other' | 'both'
  /** Boards along the landing slope. */
  /** marks: the wall is blue from the start of the landing area to the K-point and red from there to the hill size. bare: no safety net behind it. */
  guard: { color: string; kind: number; marks?: true; bare?: true }
  stands: StandKind
  masts: 'tube' | 'lattice' | 'arc'
  screens: 'none' | 'left' | 'both'; screenPost: 'tube' | 'pylon' | 'lean' | 'sail'
  /** Stretch of the slope with a screen on the side of the judges, where it stands behind their tower, and on the other side. */
  screenSpan?: { judges: [from: number, to: number]; other: [from: number, to: number] }
  /** What the smaller neighbour does differently. */
  second?: Partial<HillDesign>
}
const CONCRETE = '#b6babd', WHITE = '#e8ebee', DARK = '#2f363e', STEEL = '#8d969f', LARCH = '#a9794a', ANTHRACITE = '#454c55'
const clad = (wall: string, kind: number, frame = WHITE, roof = DARK): Cladding => ({ wall, kind, frame, roof })

const BASE: HillDesign = {
  sign: 'NORDIC ELITE', signPaint: ['#ffffff', '#101820'], body: 'box', skin: CONCRETE, parapet: { kind: 'panel', color: WHITE }, piers: 'columns', pierAt: [0.3, 0.46, 0.62, 0.78], pierColor: CONCRETE,
  tower: 'core', clad: clad(ANTHRACITE, 6), lift: 'none', liftOut: 27, judges: 'glass', judgesClad: clad(WHITE, 6), stands: 'steel', masts: 'tube', screens: 'none', screenPost: 'tube',
  judgesAt: [0.76, 9.5], judgesOn: 'each', benches: 'none', guard: { color: '#eef2f5', kind: 6 },
}
const DESIGNS: Record<string, Partial<HillDesign>> = {
  ruka: { sign: 'RUKA', body: 'truss', skin: '#2f5f57', parapet: { kind: 'panel', color: '#c3cbd0' }, piers: 'lattice', pierAt: [0.52, 0.68, 0.84], pierColor: '#2f5f57', tower: 'open', clad: clad('#59626a', 4, '#dfe4e8', DARK), lift: 'chair', judges: 'perch', judgesClad: clad('#aab3ba', 6, '#dfe4e8', '#4a535b'), judgesAt: [0.08, 21], stands: 'steel', masts: 'lattice', screens: 'left', screenPost: 'lean', guard: { color: '#a8773f', kind: 1 } },
  granasen: { sign: 'GRANÅSEN', body: 'truss', skin: '#aab1b7', parapet: { kind: 'panel', color: '#e6e8e8' }, piers: 'blade', pierAt: [0.42, 0.58, 0.74], pierColor: '#b4b8ba', tower: 'flank', clad: clad('#e3e5e4', 6, '#f4f6f7', DARK), lift: 'chair', judges: 'slant', judgesClad: clad('#c79c62', 5, '#eceff1', DARK), judgesAt: [0.5, 11], judgesOn: 'outer', stands: 'bowl', masts: 'lattice', screens: 'left', guard: { color: '#6a5140', kind: 1 }, second: { benches: 'tower' } },
  lillehammer: { sign: 'LYSGÅRDSBAKKEN', body: 'trough', skin: '#8f9496', parapet: { kind: 'slats', color: '#5d5a55' }, piers: 'columns', pierAt: [], tower: 'portal', clad: clad('#4d4b48', 5, '#23282d', '#2b3036'), lift: 'chair', judges: 'slate', judgesClad: clad('#4c5055', 5, '#c9ced2', '#23282d'), judgesAt: [0.62, 22], judgesOn: 'outer', stands: 'bowl', benches: 'tower', masts: 'arc', guard: { color: '#9b9488', kind: 1 } },
  ramsau: { sign: 'RAMSAU', body: 'trough', skin: '#a8a39a', parapet: { kind: 'slats', color: '#8a6a45' }, piers: 'frame', pierAt: [], tower: 'portal', clad: clad('#a5713c', 5, '#5d4632', '#4a3a2e'), lift: 'chair', judges: 'crate', judgesClad: clad('#6b5442', 5, '#4a3a2e', '#4a3a2e'), judgesAt: [0.16, 24], judgesRight: true, stands: 'steel', masts: 'tube', guard: { color: '#6b5a49', kind: 1 } },
  seefeld: { sign: 'SEEFELD', body: 'truss', skin: '#7b858e', parapet: { kind: 'panel', color: '#6d7780' }, piers: 'lattice', pierAt: [0.5, 0.68, 0.86], pierColor: '#7b858e', tower: 'tray', clad: clad('#565f68', 4, '#c9ced2', DARK), lift: 'slope', judges: 'wedge', judgesClad: clad('#40464d', 4, '#c9ced2', DARK), judgesAt: [0.34, 17], stands: 'steel', masts: 'tube', guard: { color: '#e6e9ea', kind: 6 } },
  fiemme: { sign: 'PREDAZZO', body: 'truss', skin: '#e4e7ea', parapet: { kind: 'panel', color: '#f1f3f5' }, piers: 'frame', pierAt: [0.14, 0.3, 0.46, 0.62, 0.78], pierColor: '#c9ced2', tower: 'hood', clad: clad('#c4bfb4', 6, '#e9ecee', '#4a5259'), judges: 'cube', judgesClad: clad('#4c4a47', 4, '#f4f6f7', DARK), judgesAt: [0.5, 23], judgesOn: 'outer', stands: 'roof', masts: 'tube', guard: { color: '#8d959c', kind: 6 }, second: { lift: 'slope', liftOut: 11 } },
  oberstdorf: { sign: 'OBERSTDORF', signPaint: ['#28313a', '#eceff1'], body: 'box', skin: '#d5d9dc', parapet: { kind: 'panel', color: '#eef1f3' }, piers: 'columns', pierAt: [0.12, 0.27, 0.42, 0.57, 0.72], pierColor: '#b9bdc0', tower: 'shaft', clad: clad('#dfe3e6', 6, '#eef1f3', DARK), lift: 'incline', judges: 'stilts', judgesClad: clad('#343b43', 5, '#eef1f3', DARK), judgesAt: [0.7, 9.5], judgesOn: 'outer', benches: 'tower', stands: 'roof', masts: 'tube', screens: 'left', screenPost: 'pylon', guard: { color: '#3b434b', kind: 5 }, second: { tower: 'portal', screens: 'both', screenPost: 'tube', benches: 'none' } },
  schonach: { sign: 'SCHONACH', signPaint: ['#5d3f2e', '#c6c6c1'], tableName: true, body: 'box', skin: '#c6c6c1', parapet: { kind: 'slats', color: '#6a4a37' }, piers: 'blade', pierAt: [0.34, 0.58, 0.8], pierColor: '#c6c6c1', tower: 'crown', clad: clad('#4a3a30', 5, '#8d969f', '#33383d'), judges: 'crate', judgesClad: clad('#5a3526', 5, '#8b8e8c', '#33383d'), judgesAt: [0.3, 20], stands: 'steel', masts: 'tube', guard: { color: '#8a8276', kind: 1 } },
  lakeplacid: { sign: 'LAKE PLACID', body: 'box', skin: '#cfcdc6', parapet: { kind: 'panel', color: '#e9e7e0' }, piers: 'blade', pierAt: [0.12, 0.34, 0.6], pierColor: '#d2d0c9', tower: 'fork', clad: clad('#d2d0c9', 2, '#dedbd2', '#1c3f7a'), lift: 'gondola', judges: 'steps', judgesClad: clad('#33383d', 5, '#8d969f', '#23282d'), judgesAt: [0.3, 13], judgesOn: 'outer', stands: 'steel', masts: 'tube', guard: { color: '#a5854f', kind: 1 } },
  kulm: { sign: 'KULM', body: 'trough', skin: '#b4b6b4', parapet: { kind: 'panel', color: '#b9c0c5' }, piers: 'columns', pierAt: [], tower: 'bridge', clad: clad('#85796c', 5, '#1c5fb8', '#8d959c'), lift: 'chair', judges: 'shingle', judgesClad: clad('#785c4a', 7, '#1c5fb8', '#7c848b'), judgesAt: [0.72, 8.1], judgesRight: true, stands: 'steel', masts: 'tube', screens: 'both', screenPost: 'sail', screenSpan: { judges: [62, 134], other: [4, 92] }, guard: { color: '#c3c9cd', kind: 4, marks: true, bare: true } },
  adlerjoch: { sign: 'ADLERJOCH', body: 'box', skin: '#cfd3d6', parapet: { kind: 'glass', color: '#cfe0ea' }, piers: 'blade', pierAt: [0.24, 0.44, 0.64], pierColor: '#cfd3d6', tower: 'slabs', clad: clad(WHITE, 6, '#f4f6f7', DARK), lift: 'incline', judges: 'glass', judgesClad: clad(LARCH, 5, '#f4f6f7', DARK), stands: 'roof', masts: 'tube' },
  skarvdal: { sign: 'STORÅSEN', body: 'truss', skin: '#4d565f', parapet: { kind: 'slats', color: '#8a8f92' }, piers: 'lattice', pierAt: [0.22, 0.44, 0.66, 0.84], pierColor: '#4d565f', tower: 'lattice', clad: clad('#8a8f92', 5, '#23282d', '#23282d'), judges: 'steps', judgesClad: clad('#3f474f', 4, '#c9ced2', '#23282d'), stands: 'bowl', masts: 'lattice', screens: 'left' },
  oberwaldau: { sign: 'TANNBACH', body: 'timber', skin: LARCH, parapet: { kind: 'slats', color: LARCH }, piers: 'frame', pierAt: [0.16, 0.34, 0.52, 0.7], pierColor: LARCH, tower: 'lodge', clad: clad(LARCH, 1, '#efe9dd', '#7a2f24'), judges: 'chalet', judgesClad: clad(LARCH, 1, '#efe9dd', '#7a2f24'), stands: 'steel', masts: 'tube' },
  lumivaara: { sign: 'LUMIVAARA', body: 'trough', skin: '#c9ced2', parapet: { kind: 'net', color: '#24405f' }, piers: 'columns', pierAt: [], tower: 'lodge', clad: clad('#dfe6ec', 4, '#1c4f94', '#1c4f94'), judges: 'cantilever', judgesClad: clad('#dfe6ec', 4, '#1c4f94', DARK), stands: 'steel', masts: 'lattice', screens: 'both' },
  planjava: { sign: 'PLANJAVA', body: 'truss', skin: WHITE, parapet: { kind: 'glass', color: '#cfe0ea' }, piers: 'vee', pierAt: [0.24, 0.46, 0.68], pierColor: WHITE, tower: 'mast', clad: clad(WHITE, 6, '#f4f6f7', '#2f6ea8'), judges: 'ribbon', judgesClad: clad('#d5dadd', 6, '#f4f6f7', '#2f6ea8'), stands: 'bowl', masts: 'arc' },
  yukigamine: { sign: 'YUKIGAMINE', body: 'box', skin: '#5a626a', parapet: { kind: 'panel', color: '#f1f3f5' }, piers: 'blade', pierAt: [0.18, 0.42, 0.66], pierColor: '#5a626a', tower: 'cores', clad: clad('#3f464d', 5, '#f1f3f5', '#b3202c'), lift: 'gondola', judges: 'steps', judgesClad: clad('#3f464d', 5, '#f1f3f5', '#b3202c'), stands: 'roof', masts: 'tube' },
}
/** Invented places: one design per tower style from the first version of the game. */
const STYLES: Record<TowerStyle, Partial<HillDesign>> = {
  concrete: { tower: 'slabs', piers: 'blade', parapet: { kind: 'glass', color: '#cfe0ea' }, judges: 'glass', lift: 'incline', stands: 'roof', clad: clad(WHITE, 6, '#f4f6f7', DARK) },
  steel: { body: 'truss', skin: STEEL, tower: 'lattice', piers: 'lattice', pierColor: STEEL, judges: 'cantilever', masts: 'lattice', clad: clad('#59656f', 4) },
  natural: { body: 'trough', tower: 'lodge', pierAt: [], parapet: { kind: 'slats', color: LARCH }, judges: 'steps', clad: clad(LARCH, 5), judgesClad: clad(LARCH, 5) },
  wood: { body: 'timber', skin: LARCH, tower: 'lodge', piers: 'frame', pierColor: LARCH, parapet: { kind: 'slats', color: LARCH }, judges: 'chalet', clad: clad(LARCH, 1), judgesClad: clad(LARCH, 1) },
  arch: { body: 'truss', skin: WHITE, tower: 'mast', piers: 'vee', pierColor: WHITE, parapet: { kind: 'glass', color: '#cfe0ea' }, judges: 'glass', masts: 'arc', clad: clad(WHITE, 6) },
  twin: { tower: 'cores', piers: 'blade', parapet: { kind: 'panel', color: WHITE }, judges: 'ribbon', lift: 'gondola', clad: clad(CONCRETE, 2), judgesClad: clad(CONCRETE, 2) },
}
export function designOf(venue: string, style: TowerStyle, main: boolean): HillDesign {
  const own = { ...BASE, ...(DESIGNS[venue] ?? STYLES[style]) }
  if (main) return own
  const cable = own.lift === 'chair' || own.lift === 'gondola'
  return { ...own, ...(cable && { lift: 'none' }), ...own.second }
}
