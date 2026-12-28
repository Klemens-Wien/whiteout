import type { Builder, V3 } from './Builder.ts'

const CONCRETE = '#a9adb1', STEEL = '#5c646d', RAIL = '#c9ced3'
/** Railing with posts, hand rail and two wires. */
export function railing(B: Builder, path: V3[], h = 1.05, color = RAIL) {
  for (let i = 0; i < path.length; i++) {
    const a = path[i]!; B.beam([a[0], a[1] - 0.05, a[2]], [a[0], a[1] + h, a[2]], 0.05, 0.05, color, { metal: 0.6, rough: 0.45 })
    const b = path[i + 1]; if (!b) continue
    B.beam([a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], 0.06, 0.06, color, { metal: 0.6, rough: 0.45 })
    for (const k of [0.36, 0.7]) B.beam([a[0], a[1] + h * k, a[2]], [b[0], b[1] + h * k, b[2]], 0.025, 0.025, color, { metal: 0.6, rough: 0.45 })
  }
}
/** Lattice mast with a lamp frame that looks at `to`. Returns the place of the light. */
export function floodMast(B: Builder, foot: V3, top: number, to: V3): V3 {
  const [x, y, z] = foot, dx = to[0] - x, dz = to[2] - z, n = Math.hypot(dx, dz) || 1, fx = dx / n, fz = dz / n, yaw = Math.atan2(fx, fz), tilt = Math.atan2(top - to[1], n) * 0.75
  B.box([x, y - 0.4, z], [2.2, 1.6, 2.2], CONCRETE, { rough: 0.9 }); B.truss([x, y, z], [x, top, z], 1.05, '#8b939b', Math.round((top - y) / 1.7), 0.13)
  for (const k of [0.33, 0.66]) B.box([x, y + (top - y) * k, z], [1.5, 0.08, 1.5], STEEL, { metal: 0.6 })
  B.box([x + fx * 0.75, top + 0.2, z + fz * 0.75], [4.2, 0.12, 0.9], STEEL, { rot: [0, yaw, 0], metal: 0.6 }); for (const h of [0.3, 1.3, 2.3]) B.box([x, top + h, z], [4.0, 0.12, 0.12], STEEL, { rot: [0, yaw, 0], metal: 0.6 })
  for (const s of [-1.95, 1.95]) B.beam([x + fz * s, top, z - fx * s], [x + fz * s, top + 2.5, z - fx * s], 0.12, 0.12, STEEL, { metal: 0.6 })
  for (let r = 0; r < 3; r++) for (let k = 0; k < 5; k++) {
    const o = -1.6 + k * 0.8, p: V3 = [x + fz * o + fx * 0.24, top + 0.45 + r * 0.95, z - fx * o + fz * 0.24]
    B.box(p, [0.7, 0.7, 0.3], '#3a4047', { rot: [tilt, yaw, 0], metal: 0.5 }); B.box([p[0] + fx * 0.19, p[1] - Math.sin(tilt) * 0.17, p[2] + fz * 0.19], [0.58, 0.58, 0.05], '#fff3e0', { rot: [tilt, yaw, 0], glow: 1, rough: 0.3 })
  }
  return [x + fx * 0.6, top + 1.4, z + fz * 0.6]
}
/** Wooden cabin on posts with door, window band and snow roof. */
export function cabin(B: Builder, at: V3, size: V3, o: { yaw?: number; ground: number; wall?: string; trim?: string }) {
  const [x, y, z] = at, [w, h, d] = size, yaw = o.yaw ?? 0, c = Math.cos(yaw), s = Math.sin(yaw), P = (a: number, b: number, e: number): V3 => [x + a * c + e * s, y + b, z - a * s + e * c], rot: V3 = [0, yaw, 0], wall = o.wall ?? '#7b5f3e', trim = o.trim ?? '#e8e4da'
  for (const a of [-1, 0, 1]) for (const e of [-1, 1]) { const p = P(a * (w / 2 - 0.2), 0, e * (d / 2 - 0.2)); if (p[1] - o.ground > 0.4) B.beam([p[0], o.ground - 0.6, p[2]], [p[0], p[1], p[2]], 0.24, 0.24, '#6a5138') }
  B.box(P(0, -0.05, 0), [w + 0.5, 0.22, d + 1.6], '#7d6243', { rot }); B.box(P(0, h / 2, 0), [w, h, d], wall, { rot, rough: 0.95 })
  B.box(P(0, h * 0.6, d / 2 + 0.03), [w * 0.86, h * 0.42, 0.06], '#1b2834', { rot, rough: 0.12, metal: 0.55 }); for (const k of [-0.43, -0.145, 0.145, 0.43]) B.box(P(k * w, h * 0.6, d / 2 + 0.06), [0.09, h * 0.46, 0.06], trim, { rot, rough: 0.6 }); for (const k of [0.38, 0.82]) B.box(P(0, h * k, d / 2 + 0.06), [w * 0.88, 0.09, 0.08], trim, { rot, rough: 0.6 })
  for (const a of [-1, 1]) for (const e of [-1, 1]) B.box(P(a * w / 2, h / 2, e * d / 2), [0.14, h, 0.14], trim, { rot, rough: 0.7 })
  B.box(P(0, h + 0.14, 0.1), [w + 0.9, 0.2, d + 1.4], '#4c4238', { rot: [0.09, yaw, 0] }); B.box(P(0, h + 0.36, 0.1), [w + 0.8, 0.26, d + 1.3], '#eef2f6', { rot: [0.09, yaw, 0], rough: 0.95 })
  railing(B, [P(-w / 2 - 0.2, 0.06, d / 2 + 0.75), P(0, 0.06, d / 2 + 0.75), P(w / 2 + 0.2, 0.06, d / 2 + 0.75)], 0.95, '#7d6243')
}
