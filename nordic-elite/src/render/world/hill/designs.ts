import type { TowerStyle } from '../../../data/venues.ts'

export type Body = 'box' | 'truss' | 'trough' | 'timber'
export type PierKind = 'blade' | 'columns' | 'vee' | 'lattice' | 'frame'
export type TowerKind = 'slabs' | 'core' | 'cores' | 'lattice' | 'lodge' | 'mast'
export type JudgesKind = 'steps' | 'glass' | 'cantilever' | 'chalet' | 'ribbon'
export type StandKind = 'bowl' | 'steel' | 'roof'
/** Wall material: colour and surface kind of the structure material (2 concrete, 4 ribbed metal, 5 slats, 6 flat panels, 1 boards). */
export interface Cladding { wall: string; kind: number; frame: string; roof: string }
/** How one venue builds. Every place has its own combination, docs/VENUES.md says what is documented and what is our reading. */
export interface HillDesign {
  sign: string
  body: Body; skin: string
  parapet: { kind: 'panel' | 'glass' | 'net' | 'slats'; color: string }
  piers: PierKind; pierAt: number[]; pierColor: string
  tower: TowerKind; clad: Cladding
  lift: 'incline' | 'gondola' | 'chair' | 'none'
  judges: JudgesKind; judgesClad: Cladding
  stands: StandKind
  masts: 'tube' | 'lattice' | 'arc'
  screens: 'none' | 'left' | 'both'
}
const CONCRETE = '#b6babd', WHITE = '#e8ebee', DARK = '#2f363e', STEEL = '#8d969f', LARCH = '#a9794a', OLD_WOOD = '#7a6350', ANTHRACITE = '#454c55'
const clad = (wall: string, kind: number, frame = WHITE, roof = DARK): Cladding => ({ wall, kind, frame, roof })

const BASE: HillDesign = {
  sign: 'NORDIC ELITE', body: 'box', skin: CONCRETE, parapet: { kind: 'panel', color: WHITE }, piers: 'columns', pierAt: [0.3, 0.46, 0.62, 0.78], pierColor: CONCRETE,
  tower: 'core', clad: clad(ANTHRACITE, 6), lift: 'none', judges: 'glass', judgesClad: clad(WHITE, 6), stands: 'steel', masts: 'tube', screens: 'none',
}
const DESIGNS: Record<string, Partial<HillDesign>> = {
  ruka: { sign: 'RUKA', body: 'truss', skin: '#7c8791', parapet: { kind: 'panel', color: '#dfe5ea' }, piers: 'lattice', pierAt: [0.52, 0.68, 0.84], pierColor: '#7c8791', tower: 'lattice', clad: clad('#5a656f', 4, WHITE, '#1c4f94'), judges: 'cantilever', judgesClad: clad('#5d646b', 5, WHITE, DARK), stands: 'steel', masts: 'lattice', screens: 'both' },
  granasen: { sign: 'GRANÅSEN', body: 'box', skin: '#aeb2b5', parapet: { kind: 'slats', color: '#8c7a66' }, piers: 'blade', pierAt: [0.42, 0.58, 0.74], pierColor: '#aeb2b5', tower: 'slabs', clad: clad('#6e5a47', 5, '#23282d', DARK), judges: 'steps', judgesClad: clad('#6e5a47', 5, '#d9dde0', DARK), stands: 'bowl', masts: 'tube', screens: 'left' },
  lillehammer: { sign: 'LYSGÅRDSBAKKEN', body: 'trough', skin: '#c4c6c6', parapet: { kind: 'glass', color: '#cfe0ea' }, piers: 'columns', pierAt: [], tower: 'lodge', clad: clad('#d8d9d6', 2, '#f0f2f3', '#5b6a72'), lift: 'chair', judges: 'ribbon', judgesClad: clad('#d8d9d6', 2, '#f0f2f3', '#5b6a72'), stands: 'bowl', masts: 'arc' },
  ramsau: { sign: 'RAMSAU', body: 'trough', skin: '#a8a39a', parapet: { kind: 'slats', color: LARCH }, piers: 'frame', pierAt: [], tower: 'lodge', clad: clad(LARCH, 1, '#5d4632', '#4a3a2e'), judges: 'chalet', judgesClad: clad(LARCH, 1, '#efe9dd', '#4a3a2e'), stands: 'steel', masts: 'tube' },
  seefeld: { sign: 'SEEFELD', body: 'truss', skin: '#c9ced2', parapet: { kind: 'glass', color: '#c4d8e4' }, piers: 'vee', pierAt: [0.5, 0.68, 0.86], pierColor: '#c9ced2', tower: 'mast', clad: clad(LARCH, 5, '#eceff1', '#b3202c'), judges: 'steps', judgesClad: clad(LARCH, 5, '#eceff1', DARK), stands: 'steel', masts: 'tube' },
  fiemme: { sign: 'PREDAZZO', body: 'truss', skin: '#e4e7ea', parapet: { kind: 'panel', color: '#f1f3f5' }, piers: 'frame', pierAt: [0.14, 0.3, 0.46, 0.62, 0.78], pierColor: '#e4e7ea', tower: 'mast', clad: clad('#e4e7ea', 6, '#f4f6f7', '#1f7a4d'), lift: 'incline', judges: 'glass', judgesClad: clad('#e4e7ea', 6, '#f4f6f7', DARK), stands: 'roof', masts: 'tube' },
  oberstdorf: { sign: 'OBERSTDORF', body: 'box', skin: '#d5d9dc', parapet: { kind: 'panel', color: '#eef1f3' }, piers: 'columns', pierAt: [0.12, 0.27, 0.42, 0.57, 0.72], pierColor: '#b9bdc0', tower: 'core', clad: clad('#b9bdc0', 2, '#eef1f3', DARK), lift: 'incline', judges: 'glass', judgesClad: clad('#b9bdc0', 2, '#eef1f3', DARK), stands: 'roof', masts: 'tube' },
  schonach: { sign: 'SCHONACH', body: 'truss', skin: '#6f777e', parapet: { kind: 'net', color: '#2c3a33' }, piers: 'lattice', pierAt: [0.1, 0.28, 0.46, 0.64, 0.82], pierColor: '#6f777e', tower: 'lattice', clad: clad(OLD_WOOD, 1, '#ded6c6', '#4a3a2e'), judges: 'chalet', judgesClad: clad(OLD_WOOD, 1, '#ded6c6', '#4a3a2e'), stands: 'steel', masts: 'lattice' },
  lakeplacid: { sign: 'LAKE PLACID', body: 'box', skin: '#c2beb4', parapet: { kind: 'panel', color: '#e9e7e0' }, piers: 'blade', pierAt: [0.12, 0.34, 0.6], pierColor: '#c2beb4', tower: 'cores', clad: clad('#c2beb4', 2, '#dedbd2', '#1c3f7a'), lift: 'gondola', judges: 'ribbon', judgesClad: clad('#c2beb4', 2, '#dedbd2', '#1c3f7a'), stands: 'steel', masts: 'tube' },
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
export const designOf = (venue: string, style: TowerStyle): HillDesign => ({ ...BASE, ...(DESIGNS[venue] ?? STYLES[style]) })
