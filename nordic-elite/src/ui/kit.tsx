import { useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { drawFlag, nationByCode } from '../data/nations.ts'
import { director } from '../game/director.ts'
import { emit } from '../game/events.ts'
import { SKILL_KEYS, SKILL_LABEL, type Skills } from '../sim/athlete.ts'
import type { Course } from '../sim/course.ts'
import { useGame } from '../state/store.ts'
import { useBackdrop, type Art } from './backdrop/Backdrop.tsx'
import { PAGE_ART } from './backdrop/pages.ts'
import { goUp } from './backTo.ts'

const flags = new Map<string, string>()
const flagUrl = (code: string) => { let u = flags.get(code); if (!u) { const c = document.createElement('canvas'); c.width = 60; c.height = 40; drawFlag(c.getContext('2d')!, nationByCode(code).flag, 0, 0, 60, 40); flags.set(code, (u = c.toDataURL())) } return u }
export const Flag = ({ n }: { n: string }) => <img className="fl" src={flagUrl(n)} alt={nationByCode(n).name} />
const D: Record<string, string> = { camera: 'M4 8h3l1.6-2.5h6.8L17 8h3v11H4zM12 10.2a3.1 3.1 0 1 0 0 6.2 3.1 3.1 0 0 0 0-6.2z', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', pause: 'M8 5v14M16 5v14', play: 'M8 5l11 7-11 7z', replay: 'M4 12a8 8 0 1 0 2.6-5.9M4 4v4.5h4.5', eye: 'M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12zM12 9.4a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2z', help: 'M9.2 9.2a2.9 2.9 0 1 1 4 2.7c-.8.4-1.2.9-1.2 1.9M12 17.3v.1', close: 'M6 6l12 12M18 6L6 18' }
export const Icon = ({ i }: { i: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={D[i]} /></svg>
export const tap = (f?: () => void) => () => { emit('click'); f?.() }
export const Btn = ({ children, on, pri, ghost, bad, off, id }: { children: ReactNode; on?: () => void; pri?: boolean; ghost?: boolean; bad?: boolean; off?: boolean; id?: string }) => <button id={id} type="button" disabled={off} className={`btn${pri ? ' pri' : ''}${ghost ? ' ghost' : ''}${bad ? ' bad' : ''}`} onClick={tap(on)}>{children}</button>
export const IconBtn = ({ i, label, on }: { i: string; label: string; on: () => void }) => <button type="button" className="ico" aria-label={label} onClick={tap(on)}><Icon i={i} /></button>
export function Seg<T extends string | number>({ v, set, items, label }: { v: T; set: (v: T) => void; items: readonly (readonly [T, string])[]; label: string }) { return <div className="field"><span className="lab">{label}</span><div className="seg" role="group" aria-label={label}>{items.map(([k, t]) => <button type="button" key={k} className={k === v ? 'on' : ''} aria-pressed={k === v} onClick={tap(() => set(k))}>{t}</button>)}</div></div> }
export function Range({ v, set, label, min = 0, max = 1, step = 0.05, show }: { v: number; set: (v: number) => void; label: string; min?: number; max?: number; step?: number; show?: string }) { return <div className="field"><label htmlFor={`r-${label}`} className="row between"><span>{label}</span><span className="num">{show ?? `${Math.round(((v - min) / (max - min)) * 100)} %`}</span></label><input id={`r-${label}`} type="range" min={min} max={max} step={step} value={v} style={{ '--f': `${((v - min) / (max - min)) * 100}%` } as CSSProperties} onChange={(e) => set(Number(e.target.value))} /></div> }
export const Switch = ({ v, set, label, sub }: { v: boolean; set: (v: boolean) => void; label: string; sub?: string }) => <button type="button" role="switch" aria-checked={v} className={`sw${v ? ' on' : ''}`} onClick={tap(() => set(!v))}><span>{label}{sub && <span className="mute small" style={{ display: 'block', lineHeight: 1.3 }}>{sub}</span>}</span><i /></button>
const Tabs = ({ v, items, set }: { v: string; items: [string, string][]; set: (v: string) => void }) => {
  const nav = useRef<HTMLElement>(null)
  useEffect(() => { const n = nav.current, b = n?.querySelector<HTMLElement>('.on'); if (n && b) n.scrollLeft = b.offsetLeft - n.clientWidth / 2 + b.offsetWidth / 2 }, [v])
  return <nav className="tabs" ref={nav}>{items.map(([k, t]) => <button type="button" key={k} className={v === k ? 'on' : ''} aria-current={v === k} onClick={tap(() => set(k))}>{t}</button>)}</nav>
}
/** Pages with a live scene choose their own backdrop. */
const usePageArt = (art: Art | undefined) => useBackdrop(art, 'read')
export function Page({ title, back, right, tabs, foot, children, half, behind, art }: { art?: Art | null; title: string; back?: () => void; right?: ReactNode; tabs?: { v: string; items: [string, string][]; set: (v: string) => void }; foot?: ReactNode; children: ReactNode; half?: 'l' | 'r'; behind?: ReactNode }) {
  const screen = useGame((s) => s.screen); usePageArt(half ? undefined : art ?? PAGE_ART[screen] ?? 'own')
  const head = <header className="head"><IconBtn i="back" label="Zurück" on={back ?? goUp} /><h1>{title}</h1>{right}</header>
  const nav = tabs && <Tabs {...tabs} />, box = useRef<HTMLDivElement>(null), shown = tabs?.v
  useLayoutEffect(() => { if (box.current) box.current.scrollTop = 0 }, [shown])
  if (half) return <main className={`page half ${half}`}>{behind}<div className="head">{head.props.children}</div><section className="panel" ref={box}>{nav}{children}</section>{foot ? <footer className="foot">{foot}</footer> : <span />}</main>
  return <main className="page"><div>{head}{nav}</div><div className="body" ref={box}><div className="wrap">{children}</div></div>{foot ? <footer className="foot">{foot}</footer> : <span />}</main>
}
export interface RowData { key: string; pl: ReactNode; nation?: string; name: string; sub?: string; v: ReactNode; v2?: ReactNode; me?: boolean; top?: boolean; medal?: number; cut?: boolean; on?: () => void }
export const Rows = ({ list }: { list: RowData[] }) => <ol className="rows">{list.map((r) => { const cls = `${r.me ? 'me ' : ''}${r.top ? 'top ' : ''}${r.cut ? 'cut' : ''}`, inner = <><span className={`pl${r.medal && r.medal <= 3 ? ` medal${r.medal}` : ''}`}>{r.pl}</span>{r.nation ? <Flag n={r.nation} /> : <span />}<span className="nm">{r.name}{r.sub && <small className="mute"> {r.sub}</small>}</span><span className="v">{r.v}{r.v2 !== undefined && <small className="mute">{r.v2}</small>}</span></>; return r.on ? <li key={r.key} style={{ display: 'contents' }}><button type="button" className={`r ${cls}`} onClick={tap(r.on)}>{inner}</button></li> : <li key={r.key} className={cls} data-me={r.me || undefined}>{inner}</li> })}</ol>
export const SkillBars = ({ s, gains }: { s: Skills; gains?: Partial<Record<keyof Skills, number>> }) => <div className="bars">{SKILL_KEYS.map((k) => { const g = gains?.[k] ?? 0; return <div className="bar" key={k}><span>{SKILL_LABEL[k]}{g > 0.04 && <span className="go small"> +{g.toFixed(1).replace('.', ',')}</span>}</span><b>{Math.round(s[k])}</b><i style={{ '--w': `${s[k] - g}%`, '--d': `${g}%` } as CSSProperties} /></div> })}</div>
export const Facts = ({ list }: { list: [string, ReactNode][] }) => <dl className="facts" data-n={list.length}>{list.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
/** Runs a function on every rendered frame, for HUD values outside React. */
export function useTick(f: (dt: number) => void) { const r = useRef(f); r.current = f; useEffect(() => director.onFrame((dt) => r.current(dt)), []) }
export function profilePath(c: Course, w: number, h: number): string { let lo = 1e9, hi = -1e9; for (const v of c.h) { lo = Math.min(lo, v); hi = Math.max(hi, v) } const s = (h - 5) / Math.max(12, hi - lo); let d = `M0 ${h}`; for (let i = 0; i <= 90; i++) { const q = (i / 90) * c.length; d += `L${((i / 90) * w).toFixed(1)} ${(h - 3 - (c.at(c.h, Math.min(q, c.length - 0.1)) - lo) * s).toFixed(1)}` } return d + `L${w} ${h}Z` }
export const Profile = ({ c, h = 64 }: { c: Course; h?: number }) => <svg viewBox={`0 0 600 ${h}`} preserveAspectRatio="none" style={{ width: '100%', height: h, display: 'block' }} role="img" aria-label={`Höhenprofil ${c.spec.name}`}><path d={profilePath(c, 600, h)} fill="var(--silver)" /></svg>
export const Scroll = ({ children }: { children: ReactNode }) => { const r = useRef<HTMLDivElement>(null); useEffect(() => { r.current?.querySelector('[data-me]')?.scrollIntoView({ block: 'center' }) }, []); return <div ref={r}>{children}</div> }
export const WEATHER = { sun: 'Sonne', bright: 'Leicht bewölkt', cloud: 'Bedeckt', wind: 'Windig', flurry: 'Leichter Schneefall', snow: 'Schneefall', storm: 'Schneesturm', fog: 'Nebel', dusk: 'Abendrot', night: 'Flutlicht' } as const
export const SNOW = { cold: 'stumpf', packed: 'griffig', fresh: 'Neuschnee', wet: 'nass' } as const
