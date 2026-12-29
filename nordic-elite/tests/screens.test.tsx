// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FORMATS, type FormatId } from '../src/data/rules.ts'
import { REAL_VENUES, VENUES } from '../src/data/venues.ts'
import { simulateStage } from '../src/game/flow.ts'
import { game, type Phase, type Screen } from '../src/state/store.ts'
import { Screens } from '../src/ui/App.tsx'
import { JumpDrillCard, RaceDrillCard } from '../src/ui/hud/DrillCards.tsx'
import { freshSave, type JumpNote } from '../src/state/save.ts'
import { makeCoach, reviewJump } from '../src/sim/coach.ts'
import { JUMP_PLAN, drillJump } from '../src/sim/drill.ts'
import { newJump, startJump, stepJump } from '../src/sim/jump.ts'
import { jumpTape, quantJump } from '../src/sim/replay.ts'
import { scoreJump } from '../src/sim/judge.ts'
import { MEN, makeComp } from './helpers.ts'

/** Builds the pages without any picture: proves that they open, link up and do not crash. Says nothing about their look. */
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
/** happy-dom has no canvas. Drawing calls are swallowed, nothing here looks at pixels. */
const pen: Record<string | symbol, unknown> = new Proxy({}, { get: (_, key) => (key === 'measureText' ? () => ({ width: 10 }) : () => pen), set: () => true })
HTMLCanvasElement.prototype.getContext = (() => pen) as never
HTMLCanvasElement.prototype.toDataURL = () => 'data:,'
let root: Root, box: HTMLElement
const errors: string[] = []
const open = (screen: Screen, tab = '') => act(async () => { game().go(screen, tab) })
const click = (element: Element | null | undefined) => act(async () => { (element as HTMLElement).click() })
const byText = (text: string) => [...box.querySelectorAll('button')].find((b) => b.textContent?.includes(text))

beforeEach(async () => {
  errors.length = 0; vi.spyOn(console, 'error').mockImplementation((...a) => { errors.push(a.map(String).join(' ')) })
  box = document.createElement('div'); document.body.append(box); root = createRoot(box)
  game().set({ screen: 'home', tab: '', ready: true, loading: null, session: null }); await act(async () => { root.render(<Screens />) })
})
afterEach(async () => { await act(async () => { root.unmount() }); box.remove(); vi.restoreAllMocks(); expect(errors).toEqual([]) })

const PAGES: [Screen, string[]][] = [
  ['modes', ['']], ['quick', ['', 'event', 'field']], ['comps', ['', 'single', 'team', 'series', 'own']], ['series', ['', 'series', 'cup']], ['training', ['jump', 'race', 'log', 'trial', 'week']], ['athletes', ['']], ['ranks', ['']], ['stats', ['']], ['career', ['']], ['create', ['']], ['help', ['']], ['room', ['']], ['tutorial', ['']],
  ['settings', ['gfx', 'ctl', 'snd', 'data']], ['venues', ['', ...VENUES.flatMap((v) => [v.id, `${v.id}:race`, `${v.id}:facts`])]],
]
describe('pages', () => {
  for (const [screen, tabs] of PAGES) it(`opens ${screen}`, async () => { for (const tab of tabs) { await open(screen, tab); expect(box.textContent!.length, `${screen} ${tab}`).toBeGreaterThan(20) } })

  it('reaches every entry of the main menu and comes back', async () => {
    const entries = [...box.querySelectorAll('nav button, #play, #career')].length; expect(entries).toBeGreaterThanOrEqual(8)
    for (let i = 0; i < entries; i++) {
      await open('home'); const entry = [...box.querySelectorAll('nav button, #play, #career')][i]!; await click(entry); expect(game().screen, entry.textContent!).not.toBe('home')
      await click(box.querySelector('[aria-label="Zurück"]')); expect(game().screen, entry.textContent!).toBe('home')
    }
  })
  it('reaches every way to play', async () => {
    const targets = new Set<string>(), buttons = () => [...box.querySelectorAll('.gstory button, .head button')]
    await open('modes'); const tiles = [...box.querySelectorAll('[data-tile]')].map((tile) => tile.getAttribute('data-tile')!); expect(tiles.length).toBeGreaterThan(9)
    for (const tile of tiles) {
      const choose = async () => { await open('modes', tile === 'career' ? 'worldcup' : 'career'); await click(box.querySelector(`[data-tile="${tile}"]`)) }
      await choose(); expect(box.querySelector(`[data-tile="${tile}"]`)!.getAttribute('aria-pressed'), tile).toBe('true')
      for (let i = 0, count = buttons().length; i < count; i++) { await choose(); await click(buttons()[i]); targets.add(game().screen) }
    }
    for (const screen of ['quick', 'career', 'series', 'comps', 'training', 'tutorial', 'ranks', 'home']) expect([...targets]).toContain(screen)
  })
  it('survives a press on every button of every page', async () => {
    const starts = /starten|springen|Los|Start|Weiter|laufen|Beginnen|Anlegen|Fortsetzen|Übertragen|Kopieren|Verbinden|Erstellen|Beitreten/i, dead: string[] = []; let pressed = 0
    for (const [screen, tabs] of PAGES) for (const tab of tabs.slice(0, 5)) {
      await open('home'); await open(screen, tab); const count = box.querySelectorAll('button').length
      for (let i = 0; i < count; i++) {
        await open('home'); await open(screen, tab); const button = box.querySelectorAll('button')[i]; if (!button || button.disabled || button.id === 'start' || (screen === 'training' && tab !== 'jump' && button.classList.contains('withart')) || starts.test(button.textContent! + button.getAttribute('aria-label'))) continue
        await click(button); pressed++; if (!box.textContent && game().screen !== 'play') dead.push(`${screen}/${tab}: ${button.textContent}`)
      }
    }
    expect(dead).toEqual([]); expect(pressed).toBeGreaterThan(150)
  }, 60_000)
  it('shows briefing, tables and ceremony of every format', async () => {
    for (const format of Object.keys(FORMATS) as FormatId[]) {
      const comp = makeComp(format, 100, { player: MEN[4]!.id }), stage = (phase: Phase) => act(async () => { game().set({ screen: 'event', session: { comp, ctx: { kind: 'quick' }, phase, row: null, order: 0 }, v: game().v + 1 }) })
      await stage('brief'); expect(box.textContent, format).toContain(comp.spec.venue.place)
      for (let guard = 0; comp.current && guard < 12; guard++) { await act(async () => { simulateStage() }); expect(['board', 'raceboard']).toContain(game().session!.phase); expect(box.textContent!.length, format).toBeGreaterThan(200) }
      expect(comp.done, format).toBe(true); await stage('podium'); expect(box.textContent, format).toContain(comp.final[0]!.entry.name)
    }
  }, 60_000)
  it('shows credits for the map data at every real venue', async () => {
    for (const venue of REAL_VENUES) { await open('venues', `${venue.id}:facts`); for (const part of ['OpenStreetMap contributors', 'WorldCover', 'Mapzen', 'Näherung']) expect(box.textContent, venue.id).toContain(part) }
  })
  it('changes settings from the page', async () => {
    await open('settings', 'gfx'); await click(byText('Ultra')); expect(game().save.settings.quality).toBe('ultra'); await click(byText('Automatisch')); expect(game().save.settings.quality).toBe('auto')
  })
  it('keeps the log book and the choice of the training', async () => {
    const note = (distance: number, crashed: boolean): JumpNote => ({ venue: 'kulm', hill: 0, who: 'x', name: 'X', focus: 'full', gate: 20, wind: 0.3, distance, points: 150, timing: 0.01, lost: [1, 2, 6, 0.5], telemark: !crashed, crashed, at: '2026-12-28' })
    await act(async () => { game().patch(() => ({ training: { ...freshSave().training, jumps: [note(201.5, false), note(188, true), note(214, false)] } })) }); await open('training', 'log')
    for (const part of ['214,0 m', 'Sturz', 'Kulm, HS 235', '−6,0 m']) expect(box.textContent).toContain(part)
    await open('training', 'race'); await click(byText('Hauptanstieg')); expect(game().save.training.race.section).toBeGreaterThan(0); await open('home'); await open('training', 'race'); expect(box.querySelector('.sections .on')!.textContent).toContain('Hauptanstieg')
    await act(async () => { game().patch(() => ({ training: freshSave().training })) })
  })
  it('evaluates a jump and a run', async () => {
    const athlete = MEN[4]!, env = drillJump({ ...JUMP_PLAN, venue: 'kulm' }, athlete, 1), params = { skills: athlete.skills, massKg: athlete.massKg, form: 1, assist: 0.5 }, s = newJump(env), coach = makeCoach(env), tape = jumpTape(); startJump(s)
    for (let i = 0; i < 6000 && s.phase !== 'done'; i++) { const input = quantJump(coach.control(s)); tape.push(input); stepJump(s, input, env, params) }
    const drill = { athlete, back: ['training', 'jump'] as [Screen, string], round: 1, run: null, jump: { score: scoreJump(s, env.hill.spec, env.seed, env.gate), review: reviewJump(env, params, tape) }, log: [{ venue: 'kulm', hill: 0, who: 'x', name: 'X', focus: 'full' as const, gate: 20, wind: 0, distance: s.distance, points: 1, timing: 0, lost: [0, 0, 0, 0] as [number, number, number, number], telemark: true, crashed: false, at: '' }] }
    await act(async () => { root.render(<JumpDrillCard drill={{ ...drill, kind: 'jump' }} />) }); for (const part of ['Genau auf der Kante.', 'Telemark im richtigen Moment.', 'Nächster Sprung']) expect(box.textContent).toContain(part)
    const run = { time: 25.5, splits: [8, 17, 25.5], best: { time: 26, splits: [8.2, 17, 26] }, par: 24, perfect: 12, pushes: 20, top: 31, mean: 20, left: 0.7, name: 'Hauptanstieg' }
    await act(async () => { root.render(<RaceDrillCard drill={{ ...drill, kind: 'race', run }} />) }); for (const part of ['Neue Bestzeit: 0,50 s schneller.', '−0,20 s', '60 %']) expect(box.textContent).toContain(part)
  })
})
