import { gunzipSync } from 'three/examples/jsm/libs/fflate.module.js'

export interface PackedModel { size: number; short: [start: number, floats: number, scale: number][]; gz: string }

/** The opposite of tools/packModel.ts: a plain GLB again. */
export function unpackModel({ size, short, gz }: PackedModel): ArrayBuffer {
  const raw = gunzipSync(Uint8Array.from(atob(gz), (c) => c.charCodeAt(0))), out = new Uint8Array(size), view = new DataView(out.buffer), from = new DataView(raw.buffer, raw.byteOffset)
  let at = 0, read = 0, step = size - short.reduce((s, b) => s + b[1] * 4, 0)
  for (const [start, floats, scale] of short) {
    out.set(raw.subarray(read, read + start - at), at); read += start - at
    for (let i = 0; i < floats; i++, step += 2) view.setFloat32(start + i * 4, from.getInt16(step, true) * scale, true)
    at = start + floats * 4
  }
  out.set(raw.subarray(read, read + size - at), at)
  return out.buffer
}
