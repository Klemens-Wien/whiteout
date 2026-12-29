import { expect, type Page } from '@playwright/test'
// @ts-expect-error plain script without types
import { install } from '../tools/bot.mjs'

export const errors = new WeakMap<Page, string[]>()
type Ne = { director: { manual: boolean; advance: (s: number, d?: number) => void; stage: { venue: unknown }; jump: unknown; race: unknown }; game: () => Record<string, never> & { loading: unknown; setting: (s: object) => void; screen: string } }
declare global { interface Window { __ne: Ne; __bot: { jump: (f: (p: never) => boolean, max?: number) => number; race: (f: (p: never) => boolean, max?: number) => number } } }
export async function boot(page: Page, o: { save?: string; keep?: boolean } = {}) {
  if (!errors.has(page)) { const list: string[] = []; errors.set(page, list); page.on('pageerror', (e) => list.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') list.push(m.text()) }) }
  await page.addInitScript(() => { if (!localStorage.getItem('nordic-elite.save')) localStorage.setItem('nordic-elite.save', JSON.stringify({ v: 1, settings: { quality: 'low', shadows: false } })) })
  await page.goto('/?test'); await page.waitForFunction(() => window.__ne); await loaded(page); await page.evaluate(() => { window.__ne.director.manual = true }); await install(page)
}
export const loaded = (page: Page) => page.waitForFunction(() => window.__ne.director.stage?.venue && !window.__ne.game().loading, null, { timeout: 45_000 })
export const adv = (page: Page, s: number) => page.evaluate((a) => window.__ne.director.advance(a), s)
export const jump = (page: Page, cond = 'landed') => page.evaluate((c) => window.__bot.jump((p: { hud: { stage: string; phase: string } }) => p.hud.stage === c || p.hud.phase === c), cond)
export const race = (page: Page) => page.evaluate(() => window.__bot.race((p: { hud: { stage: string } }) => p.hud.stage === 'finish'))
export const clean = (page: Page) => expect(errors.get(page)).toEqual([])
export const next = (page: Page) => page.locator('#next').click()
/** The player's jump and race with the bot, tapping through every screen in between. */
export async function playEvent(page: Page) {
  await loaded(page); for (let i = 0; i < 30; i++) {
    await page.waitForFunction(() => document.querySelector('#next') || window.__ne.director.jump || window.__ne.director.race); const now = await page.evaluate(() => (window.__ne.director.jump ? 'jump' : window.__ne.director.race ? 'race' : 'page') + (document.querySelector('#next') ? '+' : ''))
    if (now === 'jump') await jump(page); else if (now === 'race') { await race(page); await adv(page, 2.5) } else { const title = await page.locator('h1').first().textContent().catch(() => ''); const pod = await page.evaluate(() => (window.__ne.game() as never as { session: { phase: string } | null }).session?.phase === 'podium'); if (pod) return title; await next(page); await page.waitForTimeout(80); await loaded(page) }
  }
  throw new Error('event did not end')
}
const IN_MODES: Record<string, string> = { Training: 'Zum Training', 'Steuerung üben': 'Steuerung üben', Ranglisten: 'Ranglisten öffnen' }, TILE: Record<string, string> = { Training: 'training', 'Steuerung üben': 'training', Ranglisten: 'ranks' }
/** Main menu entries open directly, the others sit one level below "Spielen". */
export async function openFromMenu(page: Page, name: string) {
  const action = IN_MODES[name]; if (!action) { await page.locator('nav').getByRole('button', { name: new RegExp(`^${name}`) }).first().click(); return }
  await page.locator('#play').click(); await page.locator(`[data-tile=${TILE[name]}]`).click(); await page.getByRole('button', { name: action }).click()
}
