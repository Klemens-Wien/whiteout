import { randomInt } from 'node:crypto'
import type { ServerResponse } from 'node:http'
import type { PlayerRow } from './db.ts'

/** Live races: rooms in memory. Everyone skis the own simulation; the room relays positions and checks the results. */
export const CODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const newCode = (n = 5) => Array.from({ length: n }, () => CODE[randomInt(CODE.length)]).join('')
interface Member { p: PlayerRow; out: ServerResponse | null; ready: boolean; time: number | null; pos: number[] | null }
export interface Room { code: string; board: string; host: string; members: Map<string, Member>; startAt: number; touched: number }
export class Rooms {
  map = new Map<string, Room>(); max = 8; limit = 500
  create(board: string, p: PlayerRow): Room | null { this.sweep(); if (this.map.size >= this.limit) return null; let code = newCode(); while (this.map.has(code)) code = newCode(); const r: Room = { code, board, host: p.id, members: new Map(), startAt: 0, touched: Date.now() }; this.map.set(code, r); return r }
  view(r: Room) { return { type: 'room', code: r.code, board: r.board, host: r.host, now: Date.now(), startAt: r.startAt, members: [...r.members.values()].map((m) => ({ id: m.p.id, name: m.p.name, nation: m.p.nation, ready: m.ready, time: m.time, here: !!m.out })) } }
  send(r: Room, msg: unknown, except?: string) { const line = JSON.stringify(msg) + '\n'; for (const [id, m] of r.members) if (id !== except) m.out?.write(line) }
  /** Opens the stream of one member: one JSON message per line. */
  join(r: Room, p: PlayerRow, res: ServerResponse): boolean {
    const old = r.members.get(p.id); if (!old && (r.members.size >= this.max || r.startAt)) return false; old?.out?.end()
    const m: Member = old ?? { p, out: null, ready: false, time: null, pos: null }; m.out = res; r.members.set(p.id, m); r.touched = Date.now(); this.send(r, this.view(r))
    const beat = setInterval(() => res.write('{"type":"ping"}\n'), 10_000); beat.unref()
    res.on('close', () => { clearInterval(beat); if (m.out !== res) return; m.out = null; if (!r.startAt) r.members.delete(p.id); if (r.host === p.id) { const n = [...r.members.values()].find((q) => q.out); if (n) r.host = n.p.id } if (![...r.members.values()].some((q) => q.out)) this.map.delete(r.code); else this.send(r, this.view(r)) }); return true
  }
  ready(r: Room, id: string, v: boolean) { const m = r.members.get(id); if (m && !r.startAt) { m.ready = v; this.send(r, this.view(r)) } }
  /** The host starts once everybody is ready. The clock value lets the clients begin together. */
  start(r: Room, id: string): boolean { if (r.host !== id || r.startAt || [...r.members.values()].some((m) => !m.ready && m.p.id !== id)) return false; r.startAt = Date.now() + 7000; this.send(r, this.view(r)); return true }
  pos(r: Room, id: string, v: number[]) { const m = r.members.get(id); if (!m || !r.startAt || v.length !== 6 || v.some((x) => typeof x !== 'number' || !Number.isFinite(x))) return false; r.touched = Date.now(); m.pos = v; this.send(r, { type: 'pos', id, v }, id); return true }
  finish(r: Room, id: string, time: number) { const m = r.members.get(id); if (!m || !r.startAt) return; m.time = time; this.send(r, this.view(r)) }
  /** Back to the lobby for another run. */
  again(r: Room, id: string) { if (r.host !== id) return false; r.startAt = 0; for (const [k, m] of r.members) { m.ready = false; m.time = null; m.pos = null; if (!m.out) r.members.delete(k) } this.send(r, this.view(r)); return true }
  sweep() { const old = Date.now() - 3_600_000; for (const [k, r] of this.map) if (r.touched < old) { for (const m of r.members.values()) m.out?.end(); this.map.delete(k) } }
}
