import { clamp, lerp, wrapAngle } from './math.ts'

/** Control point of a closed cross-country loop: x/z in metres (venue frame), h = height above the stadium. */
export type CoursePoint = [x: number, z: number, h: number]
export interface CourseSpec {
  id: string
  name: string
  length: number          // official loop length in metres
  width: number
  points: CoursePoint[]
  sections: { at: number; name: string }[]   // fraction of the loop -> name
}
export interface Course {
  spec: CourseSpec
  length: number
  n: number
  step: number
  x: Float32Array; z: Float32Array; h: Float32Array
  heading: Float32Array   // travel direction: x = sin, z = cos
  curv: Float32Array      // 1/m, + = left-hand bend. Lateral offsets d are + to the right
  grade: Float32Array     // dh/ds
  climb: number           // total ascent per loop
  at(arr: Float32Array, s: number): number
  pos(s: number, d: number): { x: number; z: number; h: number; heading: number }
  sectionAt(s: number): string
}

const cr = (a: number, b: number, c: number, d: number, t: number) => {
  const t2 = t * t, t3 = t2 * t
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3)
}

/** Closed spline resampled to equal arc length; the plan is scaled so that the loop has exactly its official length. */
export function buildCourse(spec: CourseSpec): Course {
  const P = spec.points, m = P.length, SUB = 40
  const rx: number[] = [], rz: number[] = [], rh: number[] = []
  for (let i = 0; i < m; i++) for (let k = 0; k < SUB; k++) {
    const a = P[(i + m - 1) % m]!, b = P[i]!, c = P[(i + 1) % m]!, d = P[(i + 2) % m]!, t = k / SUB
    rx.push(cr(a[0], b[0], c[0], d[0], t)); rz.push(cr(a[1], b[1], c[1], d[1], t)); rh.push(cr(a[2], b[2], c[2], d[2], t))
  }
  const cnt = rx.length
  let raw = 0
  for (let i = 0; i < cnt; i++) raw += Math.hypot(rx[(i + 1) % cnt]! - rx[i]!, rz[(i + 1) % cnt]! - rz[i]!)
  const scale = spec.length / raw, ox = P[0]![0], oz = P[0]![1]
  for (let i = 0; i < cnt; i++) { rx[i] = ox + (rx[i]! - ox) * scale; rz[i] = oz + (rz[i]! - oz) * scale }
  const n = Math.round(spec.length / 2), step = spec.length / n
  const x = new Float32Array(n), z = new Float32Array(n), h = new Float32Array(n), heading = new Float32Array(n), curv = new Float32Array(n), grade = new Float32Array(n)
  let seg = 0, acc = 0, segLen = Math.hypot(rx[1]! - rx[0]!, rz[1]! - rz[0]!)
  for (let i = 0; i < n; i++) {
    const want = i * step
    while (acc + segLen < want && seg < cnt - 1) { acc += segLen; seg++; segLen = Math.hypot(rx[(seg + 1) % cnt]! - rx[seg]!, rz[(seg + 1) % cnt]! - rz[seg]!) }
    const t = segLen > 0 ? (want - acc) / segLen : 0, j = (seg + 1) % cnt
    x[i] = lerp(rx[seg]!, rx[j]!, t); z[i] = lerp(rz[seg]!, rz[j]!, t); h[i] = lerp(rh[seg]!, rh[j]!, t)
  }
  // light smoothing of the height so that grades have no kinks
  for (let pass = 0; pass < 6; pass++) { const c = h.slice(); for (let i = 0; i < n; i++) h[i] = (c[(i + n - 1) % n]! + 2 * c[i]! + c[(i + 1) % n]!) / 4 }
  let climb = 0
  for (let i = 0; i < n; i++) {
    const a = (i + n - 1) % n, b = (i + 1) % n
    heading[i] = Math.atan2(x[b]! - x[a]!, z[b]! - z[a]!)
    grade[i] = (h[b]! - h[a]!) / (2 * step)
    climb += Math.max(0, h[b]! - h[i]!)
  }
  for (let i = 0; i < n; i++) curv[i] = wrapAngle(heading[(i + 2) % n]! - heading[(i + n - 2) % n]!) / (4 * step)
  const smoothC = curv.slice(); for (let i = 0; i < n; i++) curv[i] = (smoothC[(i + n - 1) % n]! + 2 * smoothC[i]! + smoothC[(i + 1) % n]!) / 4
  const at = (arr: Float32Array, s: number) => {
    const f = (((s % spec.length) + spec.length) % spec.length) / step, i = Math.floor(f) % n
    return lerp(arr[i]!, arr[(i + 1) % n]!, f - Math.floor(f))
  }
  const headingAt = (s: number) => {
    const f = (((s % spec.length) + spec.length) % spec.length) / step, i = Math.floor(f) % n
    return heading[i]! + wrapAngle(heading[(i + 1) % n]! - heading[i]!) * (f - Math.floor(f))
  }
  const secs = [...spec.sections].sort((a, b) => a.at - b.at)
  return {
    spec, length: spec.length, n, step, x, z, h, heading, curv, grade, climb, at,
    pos: (s, d) => { const hd = headingAt(s); return { x: at(x, s) - Math.cos(hd) * d, z: at(z, s) + Math.sin(hd) * d, h: at(h, s), heading: hd } },
    sectionAt: (s) => { const f = clamp((((s % spec.length) + spec.length) % spec.length) / spec.length, 0, 1); let name = secs.at(-1)?.name ?? ''; for (const q of secs) if (q.at <= f) name = q.name; return name },
  }
}
