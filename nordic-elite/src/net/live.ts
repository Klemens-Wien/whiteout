import { create } from 'zustand'
import type { LiveField, LiveSample } from '../game/RacePlay.ts'
import type { AthleteOptions } from '../render/athlete/AthleteModel.ts'
import { game } from '../state/store.ts'
import { call, serverUrl } from './client.ts'

/** Live race with friends. The server relays positions; every result is simulated again there before it counts. */
export interface Member { id: string; name: string; nation: string; ready: boolean; time: number | null; here: boolean }
export interface RoomView { code: string; board: string; host: string; startAt: number; members: Member[] }
interface RoomState { room: RoomView | null; msg: string }
export const useRoom = create<RoomState>(() => ({ room: null, msg: '' }))
let ac: AbortController | null = null, skew = 0; const last = new Map<string, { s: LiveSample; at: number }>()
let onStart: ((r: RoomView) => void) | null = null, running = 0
export const setStartHandler = (f: ((r: RoomView) => void) | null) => { onStart = f }
const meId = () => game().save.profile.id
function take(line: string) {
  let m: { type: string } & Record<string, unknown>; try { m = JSON.parse(line) as typeof m } catch { return }
  if (m.type === 'pos') { const [dist, d, v, phase, tech, time] = m.v as number[]; last.set(m.id as string, { s: { dist: dist!, d: d!, v: v!, phase: phase!, tech: tech!, time: time!, age: 0 }, at: performance.now() }) }
  if (m.type === 'room') { const r = m as unknown as RoomView & { now: number }; skew = r.now - Date.now(); useRoom.setState({ room: r }); if (r.startAt && r.startAt !== running) { running = r.startAt; last.clear(); onStart?.(r) } if (!r.startAt) running = 0 }
}
export async function openRoom(board: string) { const r = await call<{ code: string }>('rooms', { board }); await joinRoom(r.code) }
/** Joins and keeps reading until the room closes. Resolves once the first message has arrived. */
export async function joinRoom(code: string) {
  leaveRoom(); const c = (ac = new AbortController()), res = await fetch(`${serverUrl()}/api/rooms/${encodeURIComponent(code.trim().toUpperCase())}`, { headers: { authorization: `Bearer ${game().save.profile.token}` }, signal: c.signal }).catch(() => { throw new Error('Der Server ist nicht erreichbar.') })
  if (!res.ok || !res.body) throw new Error(res.status === 409 ? 'Der Raum ist voll oder das Rennen läuft schon.' : res.status === 404 ? 'Diesen Raum gibt es nicht.' : 'Beitritt nicht möglich.')
  const rd = res.body.getReader(), dec = new TextDecoder(); let buf = ''
  const pump = async () => { for (;;) { const { done, value } = await rd.read(); if (done) return; buf += dec.decode(value, { stream: true }); let i; while ((i = buf.indexOf('\n')) >= 0) { take(buf.slice(0, i)); buf = buf.slice(i + 1) } } }
  void pump().catch(() => {}).then(() => { if (ac === c) { ac = null; useRoom.setState({ room: null, msg: 'Die Verbindung zum Raum ist beendet.' }) } })
  for (let i = 0; i < 50 && !useRoom.getState().room; i++) await new Promise((r) => setTimeout(r, 60))
}
export function leaveRoom() { const c = ac; ac = null; c?.abort(); running = 0; last.clear(); useRoom.setState({ room: null, msg: '' }) }
const act = (what: string, body: unknown = {}) => { const r = useRoom.getState().room; return r ? call<{ value?: number }>(`rooms/${r.code}/${what}`, body) : Promise.reject(new Error('Kein Raum offen.')) }
export const setReady = (ready: boolean) => act('ready', { ready }), startRoom = () => act('start'), againRoom = () => act('again'), finishRoom = (tape: string) => act('finish', { tape })
/** Connects a running race to the room. */
export function liveField(r: RoomView, look: (m: Member, i: number) => AthleteOptions): LiveField {
  let busy = false
  return {
    riders: r.members.filter((m) => m.id !== meId()).map((m, i) => ({ id: m.id, name: m.name, look: look(m, i + 2) })), hold: () => Date.now() + skew < r.startAt - 3000,
    peek: (id) => { const q = last.get(id); return q ? { ...q.s, age: (performance.now() - q.at) / 1000 } : null },
    send: (s) => { if (busy) return; busy = true; const f = (n: number) => Math.round(n * 100) / 100; act('pos', { v: [f(s.dist), f(s.d), f(s.v), f(s.phase), s.tech, f(s.time)] }).catch(() => {}).finally(() => { busy = false }) },
  }
}
