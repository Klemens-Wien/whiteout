import { createHash, randomBytes } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { NATIONS } from '../src/data/nations.ts'
import { WC_POINTS } from '../src/data/rules.ts'
import { venueById } from '../src/data/venues.ts'
import { buildCourse, type Course } from '../src/sim/course.ts'
import { parseBoard, verify, weekId, type BoardInfo } from '../src/sim/trial.ts'
import { openDb, type PlayerRow, type ScoreRow } from './db.ts'
import { Rooms, newCode } from './live.ts'

class ApiError extends Error { status: number; constructor(status: number, code: string) { super(code); this.status = status } }
const hash = (t: string) => createHash('sha256').update(t).digest('hex'), id = (n = 9) => randomBytes(n).toString('base64url'), DAY = 86_400_000
const NAME = /^[\p{L}\p{N}][\p{L}\p{N} ._'-]{1,18}[\p{L}\p{N}.]$/u
/** Winter season of a date, for example "2026/27". It turns over in July. */
export const seasonOf = (d: Date) => { const y = d.getUTCMonth() >= 6 ? d.getUTCFullYear() : d.getUTCFullYear() - 1; return `${y}/${String(y + 1).slice(2)}` }

/** Token buckets per address and action. Nothing here is written to disk. */
class Limits {
  private m = new Map<string, { n: number; t: number }>(); off: boolean
  constructor(off: boolean) { this.off = off }
  take(key: string, burst: number, perSec: number) {
    if (this.off) return; const now = Date.now() / 1000, b = this.m.get(key) ?? { n: burst, t: now }; b.n = Math.min(burst, b.n + (now - b.t) * perSec); b.t = now; this.m.set(key, b); if (this.m.size > 20_000) for (const [k, v] of this.m) if (now - v.t > 600) this.m.delete(k)
    if (b.n < 1) throw new ApiError(429, 'rate'); b.n--
  }
}
async function body(req: IncomingMessage, max: number): Promise<Record<string, unknown>> {
  const parts: Buffer[] = []; let n = 0; for await (const c of req as AsyncIterable<Buffer>) { n += c.length; if (n > max) throw new ApiError(413, 'large'); parts.push(c) }
  try { const j: unknown = JSON.parse(Buffer.concat(parts).toString('utf8') || '{}'); if (j && typeof j === 'object' && !Array.isArray(j)) return j as Record<string, unknown> } catch { /* answered below */ } throw new ApiError(400, 'json')
}
export interface ApiOptions { file?: string; now?: () => Date; noLimits?: boolean; trustProxy?: boolean }
export function createApi(o: ApiOptions = {}) {
  const store = openDb(o.file ?? ':memory:'), { q } = store, now = o.now ?? (() => new Date()), lim = new Limits(!!o.noLimits), rooms = new Rooms(), courses = new Map<string, Course>()
  let table: { at: number; season: string; rows: unknown[] } | null = null
  const board = (v: unknown): BoardInfo => { try { return parseBoard(String(v)) } catch { throw new ApiError(400, 'board') } }
  const course = (b: BoardInfo) => { const k = `${b.venue}:${b.index}`; let c = courses.get(k); if (!c) courses.set(k, (c = buildCourse(venueById(b.venue).courses[b.index]!))); return c }
  /** The number a client reports is never used: the inputs are simulated again and that result counts. */
  const check = (b: BoardInfo, tape: unknown): number => { if (typeof tape !== 'string' || !tape || tape.length > 200_000) throw new ApiError(400, 'invalid'); try { const v = verify(b, tape, b.kind === 'race' ? course(b) : undefined).value; if (Number.isFinite(v)) return v } catch { /* answered below */ } throw new ApiError(422, 'invalid') }
  const list = (b: BoardInfo, n = 100) => { let last = NaN, r = 0; return (q.board.all(b.id, n) as unknown as (ScoreRow & { sort: number })[]).map((s, i) => { if (s.sort !== last) { r = i + 1; last = s.sort } return { id: s.id, rank: r, name: s.name, nation: s.nation, value: s.value, date: s.date, player: s.player } }) }
  const points = (ids: string[]) => { const sum = new Map<string, { name: string; nation: string; points: number; events: number }>(); for (const k of ids) for (const s of list(parseBoard(k))) { const e = sum.get(s.player) ?? { name: s.name, nation: s.nation, points: 0, events: 0 }; e.points += WC_POINTS[s.rank - 1] ?? 0; e.events++; sum.set(s.player, e) } const rows = [...sum.values()].sort((a, b) => b.points - a.points || a.name.localeCompare(b.name)); let r = 0; return rows.map((e, i) => { if (!i || rows[i - 1]!.points !== e.points) r = i + 1; return { rank: r, ...e } }) }
  function open(b: BoardInfo) {
    if (b.week) { const t = now(); if (b.week !== weekId(t) && b.week !== weekId(new Date(t.getTime() - 2 * 3_600_000))) throw new ApiError(409, 'closed') }
    if (b.cup) { const c = q.cup.get(b.cup) as { boards: string; until: string } | undefined; if (!c || !(JSON.parse(c.boards) as string[]).includes(b.id)) throw new ApiError(404, 'missing'); if (c.until < now().toISOString()) throw new ApiError(409, 'closed') }
  }
  async function route(req: IncomingMessage, res: ServerResponse, path: string[]): Promise<unknown> {
    const ip = (o.trustProxy && String(req.headers['x-forwarded-for'] ?? '').split(',').at(-1)!.trim()) || req.socket.remoteAddress || '?', post = req.method === 'POST', [what, arg, act] = path
    const who = (): PlayerRow => { const t = /^Bearer ([\w-]{20,80})$/.exec(req.headers.authorization ?? '')?.[1], p = t && (q.byToken.get(hash(t)) as PlayerRow | undefined); if (!p) throw new ApiError(401, 'auth'); return p }
    if (what === 'health') return { ok: true }
    if (what === 'rooms' && arg) {
      const p = who(), r = rooms.map.get(arg.toUpperCase()); if (!r) throw new ApiError(404, 'missing')
      if (!post) { lim.take(`join ${ip}`, 20, 0.3); if (!r.members.has(p.id) && (r.members.size >= rooms.max || r.startAt)) throw new ApiError(409, 'full'); res.writeHead(200, { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store', 'x-accel-buffering': 'no' }); rooms.join(r, p, res); return STREAM }
      if (act === 'pos') { lim.take(`pos ${p.id}`, 20, 12); const b = await body(req, 400); if (!Array.isArray(b.v) || !rooms.pos(r, p.id, b.v as number[])) throw new ApiError(400, 'invalid'); return {} }
      lim.take(`room ${p.id}`, 20, 0.5); const b = await body(req, 260_000)
      if (act === 'ready') rooms.ready(r, p.id, b.ready === true); else if (act === 'start') { if (!rooms.start(r, p.id)) throw new ApiError(409, 'wait') } else if (act === 'again') { if (!rooms.again(r, p.id)) throw new ApiError(409, 'wait') } else if (act === 'finish') { const v = check(parseBoard(r.board), b.tape); rooms.finish(r, p.id, v); return { value: v } } else throw new ApiError(404, 'missing'); return {}
    }
    lim.take(`all ${ip}`, 60, 2)
    if (post) {
      if (what === 'register') {
        lim.take(`reg ${ip}`, 5, 1 / 600); const b = await body(req, 500), name = String(b.name ?? '').normalize('NFC').replace(/\s+/g, ' ').trim(), nation = String(b.nation ?? ''); if (!NAME.test(name) || !NATIONS.some((n) => n.code === nation)) throw new ApiError(400, 'name'); const fold = name.toLowerCase(); if (q.byFold.get(fold)) throw new ApiError(409, 'taken')
        const token = randomBytes(32).toString('base64url'), pid = id(); q.addPlayer.run(pid, name, fold, nation, hash(token), now().toISOString()); return { id: pid, token, name }
      }
      const p = who()
      if (what === 'forget') { q.dropPlayer.run(p.id); table = null; return {} }
      if (what === 'scores') {
        lim.take(`score ${p.id}`, 12, 0.25); const b = await body(req, 260_000), bi = board(b.board); open(bi); const value = check(bi, b.tape), sort = bi.better === 'high' ? -value : value, old = q.mine.get(bi.id, p.id) as { id: string; sort: number } | undefined, date = now().toISOString().slice(0, 10)
        if (!old) q.addScore.run(id(), bi.id, bi.week ? seasonOf(now()) : null, p.id, value, sort, b.tape as string, date); else if (sort < old.sort) q.better.run(value, sort, b.tape as string, date, old.id); if (bi.week) table = null
        return { rank: (q.rank.get(bi.id, Math.min(sort, old?.sort ?? Infinity)) as { n: number }).n, value }
      }
      if (what === 'cups') {
        const b = await body(req, 2000), name = String(b.name ?? '').normalize('NFC').replace(/\s+/g, ' ').trim().slice(0, 24); if (name.length < 3 || !Array.isArray(b.boards) || !b.boards.length || b.boards.length > 6) throw new ApiError(400, 'invalid'); if ((q.cupsOf.get(p.id, now().toISOString()) as { n: number }).n >= 10) throw new ApiError(429, 'rate')
        let code = newCode(); while (q.cup.get(code)) code = newCode(); const ids = [...new Set(b.boards.map((x) => { const i = board(x); return `${i.kind}:${i.venue}:${i.index}:c${code}` }))]; q.addCup.run(code, name, JSON.stringify(ids), p.id, new Date(now().getTime() + 14 * DAY).toISOString()); return { code }
      }
      if (what === 'rooms') { const b = await body(req, 500), bi = board(b.board); if (bi.kind !== 'race') throw new ApiError(400, 'board'); const r = rooms.create(bi.id, p); if (!r) throw new ApiError(503, 'full'); return { code: r.code } }
    } else {
      if (what === 'boards' && arg) return { rows: list(board(arg)).map(({ player: _, ...r }) => r) }
      if (what === 'ghosts' && arg) { const g = q.ghost.get(arg); if (!g) throw new ApiError(404, 'missing'); return g }
      if (what === 'season') { const s = seasonOf(now()); if (!table || table.season !== s || Date.now() - table.at > 60_000) table = { at: Date.now(), season: s, rows: points((q.season.all(s) as { board: string }[]).map((x) => x.board)).slice(0, 100) }; return { season: s, rows: table.rows } }
      if (what === 'cups' && arg) { const c = q.cup.get(arg.toUpperCase()) as { code: string; name: string; boards: string; until: string } | undefined; if (!c) throw new ApiError(404, 'missing'); const b = JSON.parse(c.boards) as string[]; return { code: c.code, name: c.name, until: c.until, boards: b, rows: points(b) } }
    }
    throw new ApiError(404, 'missing')
  }
  async function handle(req: IncomingMessage, res: ServerResponse) {
    res.setHeader('access-control-allow-origin', '*'); res.setHeader('x-content-type-options', 'nosniff')
    if (req.method === 'OPTIONS') { res.writeHead(204, { 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST', 'access-control-max-age': '86400' }).end(); return }
    let status = 200, out: unknown
    try { const path = new URL(req.url ?? '/', 'http://x').pathname.replace(/^\/api\//, '').split('/').map(decodeURIComponent); out = await route(req, res, path); if (out === STREAM) return } catch (e) { if (e instanceof ApiError) { status = e.status; out = { error: e.message } } else if (e instanceof URIError) { status = 400; out = { error: 'invalid' } } else { console.error(e); status = 500; out = { error: 'server' } } }
    if (!res.headersSent) res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }).end(JSON.stringify(out))
  }
  return { handle, store, rooms, close: () => { for (const r of rooms.map.values()) for (const m of r.members.values()) m.out?.end(); store.close() } }
}
const STREAM = Symbol('stream')
