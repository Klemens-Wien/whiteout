import type { Four, Kit } from '../render/athlete/materials.ts'
import type { FlagSpec } from './flags.ts'

export { drawFlag, type FlagSpec } from './flags.ts'

export interface Nation { code: string; name: string; adj: string; flag: FlagSpec; kit: Kit; strength: { jump: number; xc: number; depth: number } }
/** Colours in the order base, B, C, D of the pattern sheets (tools/assets/build_national_suits.py). Own designs, no copies of team clothing. */
const kit = (code: string, c: Four, [helmet, helmet2, helmet3, shell]: [string, string, string, number], lens: string): Kit => ({ code, primary: c[0], secondary: c[1], accent: c[2], jump: c, xc: c, helmet, helmet2, helmet3, shell, lens })
export const NATIONS: Nation[] = [
  { code: 'AUT', name: 'Österreich', adj: 'österreichisch', flag: { h: ['#c8102e', '#ffffff', '#c8102e'] }, kit: kit('AUT', ['#c4142c', '#f3f4f6', '#15171b', '#8d0f1f'], ['#f3f4f6', '#c4142c', '#15171b', 0], '#d98a2a'), strength: { jump: 5, xc: 2, depth: 7 } },
  { code: 'NOR', name: 'Norwegen', adj: 'norwegisch', flag: { cross: ['#ba0c2f', '#ffffff', '#00205b'] }, kit: kit('NOR', ['#bd1a2f', '#13294f', '#f4f5f7', '#0c1a35'], ['#13294f', '#bd1a2f', '#f4f5f7', 1], '#3c6ea8'), strength: { jump: 3, xc: 5, depth: 8 } },
  { code: 'GER', name: 'Deutschland', adj: 'deutsch', flag: { h: ['#17181a', '#dd1c1a', '#ffce00'] }, kit: kit('GER', ['#17191d', '#c21b2a', '#e3ad1c', '#2b2f36'], ['#17191d', '#e3ad1c', '#c21b2a', 2], '#b8bcc2'), strength: { jump: 3, xc: 4, depth: 7 } },
  { code: 'FIN', name: 'Finnland', adj: 'finnisch', flag: { cross: ['#ffffff', '#12397d'] }, kit: kit('FIN', ['#eff2f5', '#1746a2', '#5f9bd8', '#0f2c66'], ['#eff2f5', '#1746a2', '#5f9bd8', 3], '#3c6ea8'), strength: { jump: 1, xc: 4, depth: 5 } },
  { code: 'SLO', name: 'Slowenien', adj: 'slowenisch', flag: { h: ['#ffffff', '#1a4aa0', '#d8232a'], crest: '#1a4aa0' }, kit: kit('SLO', ['#1f6fc2', '#1f8a55', '#f3f5f7', '#123a78'], ['#f3f5f7', '#1f8a55', '#1f6fc2', 2], '#d98a2a'), strength: { jump: 4, xc: -1, depth: 4 } },
  { code: 'JPN', name: 'Japan', adj: 'japanisch', flag: { disc: ['#ffffff', '#bc002d'] }, kit: kit('JPN', ['#f3f4f6', '#c8152f', '#1a1c20', '#8e0f22'], ['#c8152f', '#f3f4f6', '#1a1c20', 4], '#c94f7a'), strength: { jump: 5, xc: 1, depth: 5 } },
  { code: 'FRA', name: 'Frankreich', adj: 'französisch', flag: { v: ['#0b2a7a', '#ffffff', '#e1242f'] }, kit: kit('FRA', ['#16398c', '#f3f4f6', '#d4213a', '#0c1f52'], ['#16398c', '#f3f4f6', '#d4213a', 0], '#b8bcc2'), strength: { jump: 1, xc: 3, depth: 4 } },
  { code: 'ITA', name: 'Italien', adj: 'italienisch', flag: { v: ['#0a8a45', '#ffffff', '#cd212a'] }, kit: kit('ITA', ['#1f66c1', '#f3f5f7', '#12894a', '#0e2a5c'], ['#1f66c1', '#f3f5f7', '#12894a', 1], '#d98a2a'), strength: { jump: 1, xc: 1, depth: 4 } },
  { code: 'USA', name: 'USA', adj: 'amerikanisch', flag: { h: ['#b31942', '#ffffff', '#b31942', '#ffffff', '#b31942', '#ffffff', '#b31942'], canton: ['#0a3161', '#ffffff'] }, kit: kit('USA', ['#16284f', '#c2203a', '#f3f4f6', '#0e1a36'], ['#f3f4f6', '#16284f', '#c2203a', 1], '#3c6ea8'), strength: { jump: 0, xc: 1, depth: 3 } },
  { code: 'CZE', name: 'Tschechien', adj: 'tschechisch', flag: { wedge: ['#ffffff', '#d7141a', '#11457e'] }, kit: kit('CZE', ['#f1f3f5', '#1c469c', '#cf1f2e', '#cf1f2e'], ['#1c469c', '#f1f3f5', '#cf1f2e', 3], '#b8bcc2'), strength: { jump: 0, xc: 0, depth: 3 } },
  { code: 'EST', name: 'Estland', adj: 'estnisch', flag: { h: ['#1791d4', '#17181a', '#ffffff'] }, kit: kit('EST', ['#1c86cf', '#14171b', '#f3f5f7', '#0b4c80'], ['#14171b', '#1c86cf', '#f3f5f7', 2], '#d98a2a'), strength: { jump: 1, xc: 2, depth: 3 } },
  { code: 'POL', name: 'Polen', adj: 'polnisch', flag: { h: ['#ffffff', '#dc143c'] }, kit: kit('POL', ['#cc1533', '#f3f4f6', '#7e0d20', '#7e0d20'], ['#f3f4f6', '#cc1533', '#7e0d20', 3], '#d98a2a'), strength: { jump: 2, xc: -2, depth: 2 } },
  { code: 'SUI', name: 'Schweiz', adj: 'schweizerisch', flag: { swiss: ['#d52b1e', '#ffffff'] }, kit: kit('SUI', ['#cf2027', '#f4f5f6', '#7c0f16', '#9e141c'], ['#cf2027', '#f4f5f6', '#7c0f16', 4], '#b8bcc2'), strength: { jump: 0, xc: 1, depth: 2 } },
  { code: 'SWE', name: 'Schweden', adj: 'schwedisch', flag: { cross: ['#006aa7', '#fecc00'] }, kit: kit('SWE', ['#0f5aa8', '#f7c815', '#f4f6f8', '#0b3768'], ['#0f5aa8', '#f7c815', '#f4f6f8', 0], '#d98a2a'), strength: { jump: -2, xc: 3, depth: 2 } },
  { code: 'UKR', name: 'Ukraine', adj: 'ukrainisch', flag: { h: ['#1a5bb8', '#ffd500'] }, kit: kit('UKR', ['#1e5db4', '#f3c61a', '#f4f6f8', '#10346b'], ['#f3c61a', '#1e5db4', '#f4f6f8', 3], '#3c6ea8'), strength: { jump: -1, xc: 0, depth: 2 } },
]
/** Cells in the flag atlas that hold nations. */
export const FLAG_CELLS = NATIONS.length
export const nationByCode = (c: string): Nation => NATIONS.find((n) => n.code === c) ?? NATIONS[0]!

