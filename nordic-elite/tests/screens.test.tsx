// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FORMATS, type FormatId } from '../src/data/rules.ts'
import { REAL_VENUES, VENUES } from '../src/data/venues.ts'
import { simulateStage } from '../src/game/flow.ts'
import { game, type Phase, type Screen } from '../src/state/store.ts'
import { Screens } from '../src/ui/App.tsx'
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
  ['modes', ['']], ['quick', ['']], ['comps', ['']], ['series', ['']], ['training', ['']], ['athletes', ['']], ['ranks', ['']], ['stats', ['']], ['career', ['']], ['create', ['']], ['help', ['']], ['room', ['']], ['tutorial', ['']],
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
    const targets = new Set<string>(); await open('modes'); const count = box.querySelectorAll('button').length; expect(count).toBeGreaterThan(7)
    for (let i = 0; i < count; i++) { await open('modes'); await click(box.querySelectorAll('button')[i]); targets.add(game().screen) }
    for (const screen of ['quick', 'career', 'series', 'comps', 'training', 'tutorial', 'ranks', 'home']) expect([...targets]).toContain(screen)
  })
  it('survives a press on every button of every page', async () => {
    const starts = /starten|springen|Los|Start|Weiter|laufen|Beginnen|Anlegen|Fortsetzen|Übertragen|Kopieren|Verbinden|Erstellen|Beitreten/i, dead: string[] = []; let pressed = 0
    for (const [screen, tabs] of PAGES) for (const tab of tabs.slice(0, 5)) {
      await open('home'); await open(screen, tab); const count = box.querySelectorAll('button').length
      for (let i = 0; i < count; i++) {
        await open('home'); await open(screen, tab); const button = box.querySelectorAll('button')[i]; if (!button || button.disabled || starts.test(button.textContent! + button.getAttribute('aria-label'))) continue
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
})
