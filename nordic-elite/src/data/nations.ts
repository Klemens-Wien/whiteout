import type { Kit } from '../render/athlete/materials.ts'

export interface Nation { code: string; name: string; adj: string; flag: FlagSpec; kit: Kit; strength: { jump: number; xc: number; depth: number } }
/** Flags are drawn from simple shapes so that UI and stadium use the same source. */
export type FlagSpec = { h?: string[]; hw?: number[]; v?: string[]; cross?: [string, string, string?]; disc?: [string, string]; canton?: [string, string]; swiss?: [string, string]; wedge?: [string, string, string]; crest?: string }
const kit = (primary: string, secondary: string, accent: string, design: number, helmet = primary, lens = '#d98a2a'): Kit => ({ primary, secondary, accent, design, helmet, lens })
export const NATIONS: Nation[] = [
  { code: 'AUT', name: 'Österreich', adj: 'österreichisch', flag: { h: ['#c8102e', '#ffffff', '#c8102e'] }, kit: kit('#b8182a', '#f1f3f5', '#17191d', 0, '#f3f4f6'), strength: { jump: 5, xc: 2, depth: 7 } },
  { code: 'NOR', name: 'Norwegen', adj: 'norwegisch', flag: { cross: ['#ba0c2f', '#ffffff', '#00205b'] }, kit: kit('#15305e', '#c1202f', '#f4f5f7', 1, '#15305e', '#3c6ea8'), strength: { jump: 3, xc: 5, depth: 8 } },
  { code: 'GER', name: 'Deutschland', adj: 'deutsch', flag: { h: ['#17181a', '#dd1c1a', '#ffce00'] }, kit: kit('#1c2024', '#e0b31f', '#c0202c', 2, '#1c2024', '#b8bcc2'), strength: { jump: 3, xc: 4, depth: 7 } },
  { code: 'FIN', name: 'Finnland', adj: 'finnisch', flag: { cross: ['#ffffff', '#12397d'] }, kit: kit('#eef1f4', '#14449a', '#14449a', 0, '#eef1f4', '#3c6ea8'), strength: { jump: 1, xc: 4, depth: 5 } },
  { code: 'SLO', name: 'Slowenien', adj: 'slowenisch', flag: { h: ['#ffffff', '#1a4aa0', '#d8232a'], crest: '#1a4aa0' }, kit: kit('#17744f', '#f1f3f5', '#123c8c', 1, '#f1f3f5'), strength: { jump: 4, xc: -1, depth: 4 } },
  { code: 'JPN', name: 'Japan', adj: 'japanisch', flag: { disc: ['#ffffff', '#bc002d'] }, kit: kit('#f1f3f5', '#c2182b', '#15181c', 2, '#c2182b', '#c94f7a'), strength: { jump: 5, xc: 1, depth: 5 } },
  { code: 'FRA', name: 'Frankreich', adj: 'französisch', flag: { v: ['#0b2a7a', '#ffffff', '#e1242f'] }, kit: kit('#1b3f8f', '#f1f3f5', '#d3202c', 0, '#1b3f8f', '#b8bcc2'), strength: { jump: 1, xc: 3, depth: 4 } },
  { code: 'ITA', name: 'Italien', adj: 'italienisch', flag: { v: ['#0a8a45', '#ffffff', '#cd212a'] }, kit: kit('#2a66b8', '#10243f', '#e8ebee', 1, '#2a66b8'), strength: { jump: 1, xc: 1, depth: 4 } },
  { code: 'USA', name: 'USA', adj: 'amerikanisch', flag: { h: ['#b31942', '#ffffff', '#b31942', '#ffffff', '#b31942', '#ffffff', '#b31942'], canton: ['#0a3161', '#ffffff'] }, kit: kit('#1a2e55', '#c62334', '#f1f3f5', 2, '#c62334', '#3c6ea8'), strength: { jump: 0, xc: 1, depth: 3 } },
  { code: 'CZE', name: 'Tschechien', adj: 'tschechisch', flag: { wedge: ['#ffffff', '#d7141a', '#11457e'] }, kit: kit('#c42533', '#1b3f7c', '#f1f3f5', 1, '#1b3f7c', '#b8bcc2'), strength: { jump: 0, xc: 0, depth: 3 } },
  { code: 'EST', name: 'Estland', adj: 'estnisch', flag: { h: ['#1791d4', '#17181a', '#ffffff'] }, kit: kit('#2f86c8', '#15181c', '#f1f3f5', 0, '#15181c'), strength: { jump: 1, xc: 2, depth: 3 } },
  { code: 'POL', name: 'Polen', adj: 'polnisch', flag: { h: ['#ffffff', '#dc143c'] }, kit: kit('#d01f3c', '#f1f3f5', '#1c2024', 2, '#f1f3f5'), strength: { jump: 2, xc: -2, depth: 2 } },
  { code: 'SUI', name: 'Schweiz', adj: 'schweizerisch', flag: { swiss: ['#d52b1e', '#ffffff'] }, kit: kit('#cc2a22', '#1b1e22', '#f1f3f5', 0, '#1b1e22', '#b8bcc2'), strength: { jump: 0, xc: 1, depth: 2 } },
  { code: 'SWE', name: 'Schweden', adj: 'schwedisch', flag: { cross: ['#006aa7', '#fecc00'] }, kit: kit('#1259a5', '#f6c616', '#f1f3f5', 1, '#1259a5'), strength: { jump: -2, xc: 3, depth: 2 } },
  { code: 'UKR', name: 'Ukraine', adj: 'ukrainisch', flag: { h: ['#1a5bb8', '#ffd500'] }, kit: kit('#1f5fb4', '#f0c419', '#15181c', 1, '#f0c419', '#3c6ea8'), strength: { jump: -1, xc: 0, depth: 2 } },
]
/** Cells in the flag atlas that hold nations. */
export const FLAG_CELLS = NATIONS.length
export const nationByCode = (c: string): Nation => NATIONS.find((n) => n.code === c) ?? NATIONS[0]!

export function drawFlag(g: CanvasRenderingContext2D, f: FlagSpec, x: number, y: number, w: number, h: number) {
  const R = (c: string, a: number, b: number, cw: number, ch: number) => { g.fillStyle = c; g.fillRect(x + a * w, y + b * h, cw * w + 0.5, ch * h + 0.5) }
  f.h?.forEach((c, i) => R(c, 0, i / f.h!.length, 1, 1 / f.h!.length)); f.v?.forEach((c, i) => R(c, i / f.v!.length, 0, 1 / f.v!.length, 1))
  if (f.cross) { const [bg, a, b] = f.cross; R(bg, 0, 0, 1, 1); const t = b ? 0.25 : 0.27; R(a, 0.273 - 0.0, 0, t * 0.7, 1); R(a, 0, 0.5 - t / 2, 1, t); if (b) { R(b, 0.273 + 0.044, 0, 0.0875, 1); R(b, 0, 0.5 - 0.0625, 1, 0.125) } }
  if (f.disc) { R(f.disc[0], 0, 0, 1, 1); g.fillStyle = f.disc[1]; g.beginPath(); g.arc(x + w / 2, y + h / 2, h * 0.3, 0, 7); g.fill() }
  if (f.canton) { R(f.canton[0], 0, 0, 0.42, 4 / 7); g.fillStyle = f.canton[1]; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { g.beginPath(); g.arc(x + w * (0.06 + i * 0.1), y + h * (0.1 + j * 0.18), h * 0.028, 0, 7); g.fill() } }
  if (f.swiss) { R(f.swiss[0], 0, 0, 1, 1); const u = h / w; R(f.swiss[1], 0.5 - 0.1 * u, 0.2, 0.2 * u, 0.6); R(f.swiss[1], 0.5 - 0.3 * u, 0.4, 0.6 * u, 0.2) }
  if (f.wedge) { R(f.wedge[0], 0, 0, 1, 0.5); R(f.wedge[1], 0, 0.5, 1, 0.5); g.fillStyle = f.wedge[2]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * 0.5, y + h / 2); g.lineTo(x, y + h); g.fill() }
  if (f.crest) { g.fillStyle = f.crest; g.fillRect(x + w * 0.2, y + h * 0.16, w * 0.13, h * 0.3); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x + w * 0.21, y + h * 0.42); g.lineTo(x + w * 0.265, y + h * 0.26); g.lineTo(x + w * 0.32, y + h * 0.42); g.fill() }
}
