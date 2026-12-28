/** Flags are drawn from simple shapes so that UI and stadium use the same source. */
export type FlagSpec = { h?: string[]; hw?: number[]; v?: string[]; cross?: [string, string, string?]; disc?: [string, string]; canton?: [string, string]; swiss?: [string, string]; wedge?: [string, string, string]; crest?: string }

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
