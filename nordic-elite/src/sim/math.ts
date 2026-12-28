export const G = 9.81
export const DEG = Math.PI / 180
export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v)
export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const invLerp = (a: number, b: number, v: number) => clamp01((v - a) / (b - a))
export const smooth = (t: number) => { const x = clamp01(t); return x * x * (3 - 2 * x) }
export const smoothstep = (a: number, b: number, v: number) => smooth((v - a) / (b - a))
/** Frame-rate independent exponential approach. */
export const damp = (a: number, b: number, rate: number, dt: number) => a + (b - a) * (1 - Math.exp(-rate * dt))
export const wrapAngle = (a: number) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a }
export const round1 = (v: number) => Math.round(v * 10) / 10
