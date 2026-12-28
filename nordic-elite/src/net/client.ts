import { game } from '../state/store.ts'

/** Client of the optional online service (server/). Without an address the game stays offline and says so. */
export interface OnlineRow { id: string; rank: number; name: string; nation: string; value: number; date: string }
declare global { interface Window { __NE_SERVER?: string } }
export const serverUrl = (): string | null => { const s = game().save.settings.server.trim() || window.__NE_SERVER; return s ? s.replace(/\/+$/, '') : null }
export const online = () => serverUrl() !== null
const TEXT: Record<string, string> = { rate: 'Zu viele Anfragen. Warte kurz.', auth: 'Die Anmeldung ist abgelaufen. Melde dich neu an.', name: 'Der Name muss 3 bis 20 Zeichen haben.', invalid: 'Der Server konnte den Lauf nicht nachrechnen.', missing: 'Nicht gefunden.', taken: 'Dieser Name ist schon vergeben.', closed: 'Diese Aufgabe ist schon abgelaufen.', full: 'Der Raum ist voll oder das Rennen läuft schon.', wait: 'Es sind noch nicht alle bereit.' }
export async function call<T>(path: string, body?: unknown): Promise<T> {
  const base = serverUrl(); if (!base) throw new Error('Kein Server eingestellt.'); const t = game().save.profile.token, ac = new AbortController(), to = setTimeout(() => ac.abort(), 12000)
  try {
    const r = await fetch(`${base}/api/${path}`, { method: body ? 'POST' : 'GET', headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: ac.signal })
    const j = (await r.json().catch(() => ({}))) as T & { error?: string }; if (!r.ok) throw new Error(TEXT[j.error ?? ''] ?? `Der Server meldet Fehler ${r.status}.`); return j
  } catch (e) { if (e instanceof TypeError || (e as Error).name === 'AbortError') throw new Error('Der Server ist nicht erreichbar.'); throw e } finally { clearTimeout(to) }
}
export async function register(name: string, nation: string) { const r = await call<{ id: string; token: string; name: string }>('register', { name, nation }); game().patch((s) => ({ profile: { ...s.profile, id: r.id, token: r.token, name: r.name, nation } })) }
export const submitScore = async (board: string, tape: string) => { if (!game().save.profile.token) throw new Error('Leg zuerst unter Ranglisten, Online ein Profil an.'); return call<{ rank: number; value: number }>('scores', { board, tape }) }
export const fetchBoard = (board: string) => call<{ rows: OnlineRow[] }>(`boards/${encodeURIComponent(board)}`)
export const fetchGhost = (id: string) => call<{ board: string; name: string; value: number; tape: string }>(`ghosts/${encodeURIComponent(id)}`)
export const fetchSeason = () => call<{ season: string; rows: { rank: number; name: string; nation: string; points: number; events: number }[] }>('season')
export const createCup = (name: string, boards: string[]) => call<{ code: string }>('cups', { name, boards })
export const fetchCup = (code: string) => call<{ code: string; name: string; boards: string[]; rows: { rank: number; name: string; nation: string; points: number }[] }>(`cups/${encodeURIComponent(code)}`)
/** Removes the profile and every value it has set from the server. */
export async function forgetMe() { await call('forget', { sure: true }); game().patch((s) => ({ profile: { ...s.profile, id: '', token: '' } })) }
