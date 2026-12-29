import * as THREE from 'three'
import { drawFlag, type FlagSpec } from '../../data/flags.ts'
import { nationByCode } from '../../data/nations.ts'
import type { Kit } from './materials.ts'

type Pen = CanvasRenderingContext2D
const FACE = '"Archivo Variable", Archivo, Arial, sans-serif'

/** Size of the printed sheets. Half size saves graphics memory on the levels without post-processing. */
export const print = { scale: 1 }

/** Marks of the invented makers, each drawn into a box from -1 to 1. */
const MARKS: Record<string, (g: Pen) => void> = {
  VARGEN: (g) => { g.beginPath(); g.moveTo(-1, -0.8); g.lineTo(-0.42, -0.8); g.lineTo(0, 0.18); g.lineTo(0.42, -0.8); g.lineTo(1, -0.8); g.lineTo(0.24, 0.9); g.lineTo(-0.24, 0.9); g.fill() },
  KORVA: (g) => { g.lineWidth = 0.42; g.beginPath(); g.arc(0, 0, 0.74, 0.7, 5.2); g.stroke(); g.beginPath(); g.moveTo(0.1, -0.16); g.lineTo(1, -0.62); g.lineTo(1, -0.1); g.lineTo(0.1, 0.3); g.fill() },
  FIRNWERK: (g) => { g.beginPath(); g.moveTo(-1, 0.8); g.lineTo(-0.1, -0.9); g.lineTo(0.2, -0.36); g.lineTo(-0.44, 0.8); g.fill(); g.beginPath(); g.moveTo(-0.2, 0.8); g.lineTo(0.34, -0.14); g.lineTo(1, 0.8); g.fill() },
  LYSMARK: (g) => { for (let i = 0; i < 5; i++) { g.save(); g.translate(0, 0.62); g.rotate((i - 2) * 0.62); g.fillRect(-0.12, -1.4, 0.24, 0.86); g.restore() } g.beginPath(); g.arc(0, 0.62, 0.36, Math.PI, 0); g.fill() },
  BRANDTAL: (g) => { for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-1 + i * 0.66, 0.8); g.lineTo(-0.62 + i * 0.66, -0.8); g.lineTo(-0.2 + i * 0.66, -0.8); g.lineTo(-0.58 + i * 0.66, 0.8); g.fill() } },
  TARNQUELL: (g) => { g.lineWidth = 0.32; for (const y of [-0.5, 0.06, 0.62]) { g.beginPath(); g.moveTo(-0.95, y); g.quadraticCurveTo(-0.48, y - 0.52, 0, y); g.quadraticCurveTo(0.48, y + 0.52, 0.95, y); g.stroke() } },
  HOLMGARD: (g) => { g.fillRect(-0.8, -0.85, 0.42, 1.7); g.fillRect(0.38, -0.85, 0.42, 1.7); g.beginPath(); g.moveTo(-0.38, 0.3); g.lineTo(0.38, -0.3); g.lineTo(0.38, 0.08); g.lineTo(-0.38, 0.68); g.fill() },
}
function mark(g: Pen, brand: string, x: number, y: number, r: number, ink: string) {
  g.save(); g.translate(x, y); g.scale(r, r); g.fillStyle = g.strokeStyle = ink; g.lineCap = 'butt'; MARKS[brand]?.(g); g.restore()
}
/** Word in the widest cut that fits `width`, middle at x, y. */
function word(g: Pen, text: string, x: number, y: number, px: number, width: number, ink: string, slant = 0) {
  g.save(); g.translate(x, y); g.transform(1, 0, -slant, 1, 0, 0); g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.font = `900 ${px}px ${FACE}`; const w = g.measureText(text).width; g.scale(Math.min(width / w, 1.3), 1); g.fillText(text, 0, px * 0.04); g.restore()
}
function sheet(w: number, h: number): [HTMLCanvasElement, Pen] {
  const c = document.createElement('canvas'); c.width = Math.round(w * print.scale); c.height = Math.round(h * print.scale)
  const g = c.getContext('2d')!; g.scale(print.scale, print.scale); return [c, g]
}
function texture(c: HTMLCanvasElement) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }
function cached(store: Map<string, THREE.CanvasTexture>, key: string, make: () => HTMLCanvasElement) {
  const known = store.get(key); if (known) return known
  const t = texture(make()); store.set(key, t); return t
}

// ---- skis ----------------------------------------------------------------------------------------
/** Skis of invented makers: ground colour, ink, name. */
export const SKI_STYLES: [base: string, ink: string, brand: string][] = [['#d9f222', '#14181d', 'VARGEN'], ['#ff5c1c', '#ffffff', 'KORVA'], ['#f4f6f8', '#c4142c', 'FIRNWERK'], ['#16b4dc', '#ffffff', 'LYSMARK'], ['#1c2126', '#d9f222', 'BRANDTAL'], ['#ff3d86', '#ffffff', 'TARNQUELL'], ['#29d07c', '#10241a', 'HOLMGARD']]
const SKI = { w: 128, h: 2048 }
/** One side of a ski, tip at the top. The deck carries the binding in the middle, the running base only the name. */
function skiSide(g: Pen, [ground, ink, brand]: [string, string, string], deck: boolean, xc: boolean) {
  const { w, h } = SKI, slope = (top: number, tall: number, drop: number) => { g.beginPath(); g.moveTo(0, top); g.lineTo(w, top - drop); g.lineTo(w, top - drop + tall); g.lineTo(0, top + tall); g.fill() }
  g.fillStyle = ground; g.fillRect(0, 0, w, h); g.fillStyle = ink
  if (deck) { g.fillRect(0, 0, w, 210); slope(300, 34, 90); slope(366, 14, 90); slope(h - 250, 260, 90); slope(h - 304, 14, 90) } else { slope(120, 26, 90); slope(h - 130, 26, 90) }
  mark(g, brand, w / 2, deck ? 122 : 250, 40, deck ? ground : ink)
  const along = (y: number, px: number, width: number) => { g.save(); g.translate(w / 2, y); g.rotate(-Math.PI / 2); word(g, brand, 0, 0, px, width, ink, 0.16); g.restore() }
  if (deck) { along(690, xc ? 92 : 104, 560); g.save(); g.translate(w / 2, h - 480); g.rotate(-Math.PI / 2); word(g, xc ? 'SKATE 190' : 'FLUG 246', 0, 0, 44, 230, ink); g.restore() }
  else { along(h * 0.34, 108, 760); along(h * 0.76, 108, 760); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(w / 2 - 3, 0, 6, h) }
  g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(0, 0, 5, h); g.fillRect(w - 5, 0, 5, h)
}
const skis = new Map<string, THREE.CanvasTexture>()
/** Left half: deck. Right half: running base, mirrored because it is seen from below. */
export function skiTexture(style: [string, string, string], xc: boolean): THREE.CanvasTexture {
  return cached(skis, `${style.join()}${xc}${print.scale}`, () => {
    const [c, g] = sheet(SKI.w * 2, SKI.h); skiSide(g, style, true, xc)
    g.translate(SKI.w * 2, 0); g.scale(-1, 1); skiSide(g, style, false, xc); return c
  })
}

// ---- helmet and goggles --------------------------------------------------------------------------
const CELL = 512
/** Partner on helmet and goggle strap of each national team. */
const TEAM_PARTNERS = Object.keys(MARKS)
export const partnerOf = (code: string) => TEAM_PARTNERS[(code.charCodeAt(0) * 5 + code.charCodeAt(1) * 3 + code.charCodeAt(2)) % TEAM_PARTNERS.length]!
const light = (hex: string) => { const c = new THREE.Color(hex); return c.r * 0.3 + c.g * 0.59 + c.b * 0.11 > 0.32 }
const helmets = new Map<string, THREE.CanvasTexture>()
/**
 * Stickers in four cells: side, front, back and goggle strap. The shader lays them on the shell by its shape
 * (`HELMET_PRINT`), 25 cm across one cell from front to back and 21 cm from left to right.
 */
export function helmetTexture(kit: Kit): THREE.CanvasTexture {
  return cached(helmets, `${kit.code}${kit.helmet}${kit.helmet2}${print.scale}`, () => {
    const [c, g] = sheet(CELL * 2, CELL * 2), brand = partnerOf(kit.code), dark = '#12161c', nation = nationByCode(kit.code), ink = light(kit.helmet) ? dark : '#ffffff'
    g.save(); mark(g, brand, 236, 150, 30, ink); word(g, brand, 350, 152, 54, 170, ink, 0.14); word(g, nation.code, 330, 224, 50, 100, ink); g.restore()
    g.save(); g.translate(CELL, 0); g.fillStyle = '#10233f'; g.beginPath(); g.roundRect(136, 100, 240, 76, 10); g.fill(); word(g, brand, 256, 139, 50, 204, '#ffffff', 0.12); g.restore()
    g.save(); g.translate(0, CELL); flagPlate(g, nation.flag, 176, 176); word(g, nation.code, 256, 330, 78, 170, ink); g.restore()
    g.save(); g.translate(CELL, CELL); word(g, brand, 250, 128, 150, 330, '#ffffff', 0.12); g.restore()
    return c
  })
}
function flagPlate(g: Pen, flag: FlagSpec, x: number, y: number) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x - 4, y - 4, 168, 112); drawFlag(g, flag, x, y, 160, 104) }

/** `vB` is the place on the head in metres. Colours the shell, or the strap when `strap_` is set. */
export const HELMET_PRINT = /* glsl */`
uniform sampler2D uPrint; uniform float uPrintOn;
vec4 sticker_(vec2 cell, vec2 q) { vec2 in_ = step(vec2(.004), q) * step(q, vec2(.996)); vec2 uv_ = (cell + clamp(q, 0., 1.)) * .5; return textureGrad(uPrint, uv_, dFdx(q) * .5, dFdy(q) * .5) * in_.x * in_.y; }
vec4 helmetPrint_(vec3 p) {
  vec3 n_ = normalize((p - vec3(0., .07, 0.)) / vec3(.0106, .0121, .0132)); float v_ = (p.y + .02) / .205;
  if (abs(n_.x) > .6) return sticker_(vec2(0., 1.), vec2(p.x > 0. ? (.135 - p.z) / .25 : (p.z + .115) / .25, v_));
  if (n_.z > .0) return sticker_(vec2(1., 1.), vec2((p.x + .105) / .21, v_));
  return sticker_(vec2(0., 0.), vec2((.105 - p.x) / .21, v_)); }
vec4 strapPrint_(vec3 p) { float a = p.x > 0. ? (.105 - p.z) / .19 : (p.z + .085) / .19; return sticker_(vec2(1., 0.), vec2(a, .5 + (p.y - .024) / .046 * .5)); }
/** What a mirrored lens sees: sky with the glow of the sun, a dark ridge and snow below. */
vec3 lens_(vec3 r, vec3 tint) {
#ifdef USE_FOG
  float a = atan(r.x, r.z), ridge = .05 + .16 * airNoise(vec2(a * 3.1, 1.7)) + .05 * airNoise(vec2(a * 11., 4.2)), w = max(fwidth(r.y), .004);
  vec3 sky = mix(airColor(r), uAtm[4].xyz, smoothstep(.12, .75, r.y)), land = mix(uAtm[0].xyz * .30, uAtm[0].xyz * .12, smoothstep(-.02, ridge, r.y)), snow = uAtm[0].xyz * (.75 + .35 * airNoise(vec2(a * 9., r.y * 26.)));
  vec3 c = mix(mix(snow, land, smoothstep(-.03 - w, -.03 + w, r.y)), sky, smoothstep(ridge - w, ridge + w, r.y)); return c * mix(tint * 1.6, vec3(1.), .28);
#else
  return tint * .4;
#endif
}`
