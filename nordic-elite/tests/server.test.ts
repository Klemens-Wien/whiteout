import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApi, seasonOf } from '../server/api.ts'
import { parseBoard, verify, weekId, weeklyBoards } from '../src/sim/trial.ts'
import { jumpTapeOf, raceTapeOf } from './helpers.ts'

let srv: Server, base = '', api: ReturnType<typeof createApi>, now = new Date('2026-12-28T12:00:00Z')
const start = async (o = {}) => { const a = createApi({ now: () => now, ...o }), s = createServer((q, r) => void a.handle(q, r)); await new Promise<void>((f) => s.listen(0, '127.0.0.1', f)); return { a, s, base: `http://127.0.0.1:${(s.address() as AddressInfo).port}/api/` } }
beforeAll(async () => { const x = await start({ noLimits: true }); api = x.a; srv = x.s; base = x.base })
afterAll(() => { srv.closeAllConnections(); srv.close(); api.close() })
const call = async (path: string, body?: unknown, token?: string, at = base) => { const r = await fetch(at + path, { method: body ? 'POST' : 'GET', headers: { ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, json: (await r.json()) as Record<string, never> & { error?: string; rows?: { rank: number; name: string; value: number; points: number; id: string }[] } } }
const join = async (name: string) => (await call('register', { name, nation: 'AUT' })).json as unknown as { id: string; token: string; name: string }
const J = 'jump:adlerjoch:0', R = 'race:adlerjoch:1'

describe('online service', () => {
  it('creates profiles and refuses bad or taken names', async () => { const p = await join('Ada Berg'); expect(p.token.length).toBeGreaterThan(30); expect((await call('register', { name: 'ada berg', nation: 'AUT' })).json.error).toBe('taken'); for (const name of ['x', '<script>', 'a'.repeat(40), '   ']) expect((await call('register', { name, nation: 'AUT' })).status).toBe(400); expect((await call('register', { name: 'Berta', nation: 'XXX' })).status).toBe(400) })
  it('stores tokens only as a hash', async () => { const p = await join('Hash Test'), row = api.store.db.prepare('SELECT token FROM players WHERE id = ?').get(p.id) as { token: string }; expect(row.token).not.toContain(p.token); expect(row.token).toHaveLength(64) })
  it('needs a login to write', async () => { expect((await call('scores', { board: J, tape: 'a 1' })).status).toBe(401); expect((await call('scores', { board: J, tape: 'a 1' }, 'x'.repeat(43))).status).toBe(401) })
  it('ignores reported values and simulates the inputs again', async () => { const p = await join('Honest Run'), tape = jumpTapeOf(J), r = await call('scores', { board: J, tape, value: 999, distance: 300 }, p.token); expect(r.status).toBe(200); expect(r.json.value).toBe(verify(parseBoard(J), tape).value); expect(Number(r.json.value)).toBeLessThan(200) })
  it('rejects damaged, empty and endless tapes', async () => { const p = await join('Cheater'); for (const tape of ['', 'zz', '%%%', '0 zzzzzz', 'x'.repeat(250_000), 42]) expect((await call('scores', { board: J, tape }, p.token)).status, String(tape).slice(0, 20)).toBeGreaterThanOrEqual(400); expect((await call('scores', { board: 'jump:nowhere:9', tape: 'a 1' }, p.token)).status).toBe(400) })
  it('keeps the best value per player and orders the board', async () => {
    const a = await join('Racer A'), b = await join('Racer B'), fast = raceTapeOf(R, 0.62), slow = raceTapeOf(R, 0.35); await call('scores', { board: R, tape: slow }, a.token); expect((await call('scores', { board: R, tape: fast }, b.token)).json.rank).toBe(1); expect((await call('scores', { board: R, tape: slow }, b.token)).json.rank).toBe(1)
    const rows = (await call(`boards/${R}`)).json.rows!; expect(rows.map((r) => r.name)).toEqual(['Racer B', 'Racer A']); expect(rows[0]!.value).toBeLessThan(rows[1]!.value); expect('player' in rows[0]!).toBe(false); const g = (await call(`ghosts/${rows[0]!.id}`)).json as unknown as { tape: string; board: string }; expect(g.tape).toBe(fast); expect(g.board).toBe(R)
  })
  it('counts weekly boards for the season and closes old ones', async () => {
    const p = await join('Weekly Wins'), [jb] = weeklyBoards(weekId(now)), old = jb!.replace(/w.*/, 'w2026-10'), tape = jumpTapeOf(jb!); expect((await call('scores', { board: jb, tape }, p.token)).status).toBe(200); expect((await call('scores', { board: old, tape }, p.token)).json.error).toBe('closed')
    const s = (await call('season')).json; expect(s.season).toBe('2026/27'); expect(s.rows![0]).toMatchObject({ name: 'Weekly Wins', points: 100, events: 1 }); expect(seasonOf(new Date('2027-03-01'))).toBe('2026/27'); expect(seasonOf(new Date('2027-07-01'))).toBe('2027/28')
  })
  it('runs a tournament among friends with its own boards', async () => {
    const a = await join('Cup Host'), b = await join('Cup Guest'), { code } = (await call('cups', { name: 'Freundescup', boards: [J, R] }, a.token)).json as unknown as { code: string }, cup = (await call(`cups/${code}`)).json as unknown as { boards: string[]; rows: unknown[] }; expect(cup.boards).toHaveLength(2); expect(cup.boards[0]).toBe(`${J}:c${code}`); expect(cup.rows).toHaveLength(0)
    const jb = cup.boards[0]!; expect((await call('scores', { board: jb, tape: jumpTapeOf(jb) }, a.token)).status).toBe(200); expect((await call('scores', { board: jb, tape: jumpTapeOf(jb, { early: 0.15 }) }, b.token)).status).toBe(200); expect((await call(`cups/${code}`)).json.rows!.map((r) => [r.name, r.points])).toEqual([['Cup Host', 100], ['Cup Guest', 90]])
    expect((await call('scores', { board: `${J}:cAAAAA`, tape: 'a 1' }, a.token)).status).toBe(404); const t = now; now = new Date('2027-02-01T00:00:00Z'); expect((await call('scores', { board: jb, tape: jumpTapeOf(jb) }, a.token)).json.error).toBe('closed'); now = t
  })
  it('deletes a profile with all its values', async () => { const p = await join('Gone Soon'); await call('scores', { board: R, tape: raceTapeOf(R, 0.5) }, p.token); expect((await call('forget', { sure: true }, p.token)).status).toBe(200); expect((await call(`boards/${R}`)).json.rows!.some((r) => r.name === 'Gone Soon')).toBe(false); expect((await call('scores', { board: R, tape: 'a 1' }, p.token)).status).toBe(401) })
  it('limits the number of requests', async () => { const x = await start(); let last = 200; for (let i = 0; i < 80 && last !== 429; i++) last = (await call('health2', undefined, undefined, x.base)).status; expect(last).toBe(429); x.s.closeAllConnections(); x.s.close(); x.a.close() })
  it('runs a live race: join, ready, start, positions, checked result', async () => {
    const h = await join('Live Host'), g = await join('Live Guest'), { code } = (await call('rooms', { board: R }, h.token)).json as unknown as { code: string }
    const listen = async (t: string) => { const ac = new AbortController(), r = await fetch(`${base}rooms/${code}`, { headers: { authorization: `Bearer ${t}` }, signal: ac.signal }), rd = r.body!.getReader(), got: Record<string, unknown>[] = []; let buf = ''; void (async () => { try { for (;;) { const { done, value } = await rd.read(); if (done) return; buf += new TextDecoder().decode(value); const p = buf.split('\n'); buf = p.pop()!; got.push(...p.map((l) => JSON.parse(l) as Record<string, unknown>)) } } catch { /* closed */ } })(); return { status: r.status, got, stop: () => ac.abort() } }
    const wait = async (f: () => boolean) => { for (let i = 0; i < 100 && !f(); i++) await new Promise((r) => setTimeout(r, 20)); expect(f()).toBe(true) }
    const A = await listen(h.token), B = await listen(g.token); await wait(() => (A.got.at(-1)?.members as unknown[])?.length === 2); expect((await call(`rooms/${code}/start`, {}, h.token)).json.error).toBe('wait'); expect((await call(`rooms/${code}/start`, {}, g.token)).status).toBe(409)
    await call(`rooms/${code}/ready`, { ready: true }, g.token); expect((await call(`rooms/${code}/start`, {}, h.token)).status).toBe(200); await wait(() => Number(B.got.at(-1)?.startAt) > 0)
    expect((await call(`rooms/${code}/pos`, { v: [12, 0.5, 6, 0.2, 1, 0] }, h.token)).status).toBe(200); await wait(() => B.got.some((m) => m.type === 'pos' && m.id === h.id)); expect(A.got.some((m) => m.type === 'pos')).toBe(false); expect((await call(`rooms/${code}/pos`, { v: ['x'] }, h.token)).status).toBe(400)
    const tape = raceTapeOf(R), fin = await call(`rooms/${code}/finish`, { tape, time: 1 }, g.token); expect(fin.json.value).toBe(verify(parseBoard(R), tape).value); await wait(() => (A.got.at(-1)?.members as { time: number | null }[])?.some((m) => m.time === fin.json.value)); A.stop(); B.stop(); await wait(() => !api.rooms.map.has(code))
  })
})
