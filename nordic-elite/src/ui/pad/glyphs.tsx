/** Line symbols of the control surface on a 32 x 32 grid. */
const GLYPH = {
  poles: 'M12 4L7 26M20 4l5 22M4 23h7M21 23h7M3 29h26',
  fast: 'M7 16l9-9 9 9M7 26l9-9 9 9',
  sprint: 'M18 3L7 18h8l-2 11 12-16h-8z',
  curve: 'M24 28V18a8 8 0 0 0-8-8H7M13 4L7 10l6 6',
  tuck: 'M7 6l9 9 9-9M7 16l9 9 9-9',
  brake: 'M6 27L14 5M26 27L18 5',
  go: 'M11 5l13 11-13 11z',
  hold: 'M16 3v15M9 12l7 7 7-7M5 27h22',
  jump: 'M16 24V5M8 13l8-8 8 8M5 29h13',
  telemark: 'M3 18h15l5-4M9 27h15l5-4',
  parallel: 'M4 16h19l5-4M4 25h19l5-4',
  heart: 'M16 27S4 20 4 12a6.4 6.4 0 0 1 12-3.2A6.4 6.4 0 0 1 28 12c0 8-12 15-12 15z',
  up: 'M8 20l8-8 8 8', down: 'M8 12l8 8 8-8', left: 'M20 8l-8 8 8 8', right: 'M12 8l8 8-8 8',
} as const
export type GlyphName = keyof typeof GLYPH
export const glyphPath = (name: GlyphName): string => GLYPH[name]
export const Glyph = ({ name }: { name: GlyphName }) => <svg className="glyph" viewBox="0 0 32 32" aria-hidden="true"><path d={GLYPH[name]} /></svg>
