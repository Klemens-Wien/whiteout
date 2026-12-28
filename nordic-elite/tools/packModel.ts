import { gzipSync } from 'node:zlib'

type Block = [start: number, floats: number, scale: number]
interface Gltf { accessors: { bufferView: number; componentType: number }[]; bufferViews: { byteOffset?: number; byteLength: number }[]; meshes: { primitives: { attributes: Record<string, number>; targets?: Record<string, number>[] }[] }[] }

/** Vertex positions and face shapes as 16-bit steps (0.06 mm on an athlete), everything else untouched, then gzip. src/render/unpackModel.ts turns it back into a plain GLB. */
export function packModel(glb: Buffer): { size: number; short: Block[]; gz: string } {
  const len = glb.readUInt32LE(12), j = JSON.parse(glb.subarray(20, 20 + len).toString()) as Gltf, bin = 28 + len, ids = new Set<number>()
  for (const m of j.meshes) for (const p of m.primitives) for (const set of [p.attributes, ...(p.targets ?? [])]) ids.add(set.POSITION!)
  const blocks = [...ids].map((i) => j.accessors[i]!).filter((a) => a.componentType === 5126).map((a) => j.bufferViews[a.bufferView]!).map((v) => ({ start: bin + (v.byteOffset ?? 0), bytes: v.byteLength })).sort((a, b) => a.start - b.start)
  const plain: Buffer[] = [], steps: Buffer[] = [], short: Block[] = []; let at = 0
  for (const { start, bytes } of blocks) {
    const n = bytes / 4, f = Array.from({ length: n }, (_, i) => glb.readFloatLE(start + i * 4)), max = f.reduce((m, x) => Math.max(m, Math.abs(x)), 0) || 1, out = Buffer.alloc(n * 2)
    f.forEach((x, i) => out.writeInt16LE(Math.round((x / max) * 32767), i * 2))
    plain.push(glb.subarray(at, start)); steps.push(out); short.push([start, n, max / 32767]); at = start + bytes
  }
  return { size: glb.length, short, gz: gzipSync(Buffer.concat([...plain, glb.subarray(at), ...steps]), { level: 9 }).toString('base64') }
}
