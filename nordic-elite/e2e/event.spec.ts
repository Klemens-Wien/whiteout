import { expect, test } from '@playwright/test'
import { adv, boot, clean, jump, loaded, next, openFromMenu, playEvent } from './util.ts'

test('a full competition: jump, results, race, ceremony, statistics', async ({ page }) => {
  await boot(page); await openFromMenu(page, 'Schneller Wettbewerb'); await page.locator('#start').click(); await playEvent(page); await adv(page, 1); await next(page); await expect(page.locator('#career')).toBeVisible()
  await openFromMenu(page, 'Statistiken'); await expect(page.locator('main')).toContainText('Bestritten'); const st = await page.evaluate(() => (window.__ne.game() as never as { save: { stats: { jumps: number; races: number; events: number; longest: number } } }).save.stats); expect(st.jumps).toBe(1); expect(st.races).toBe(1); expect(st.events).toBe(1); expect(st.longest).toBeGreaterThan(60); await clean(page)
})
test('pausing stops the clock and leaving asks first', async ({ page }) => {
  await boot(page); await openFromMenu(page, 'Schneller Wettbewerb'); await page.locator('#start').click(); await loaded(page); await next(page); await jump(page, 'flight'); await page.getByRole('button', { name: 'Pause' }).click(); await expect(page.getByRole('dialog', { name: 'Pause' })).toBeVisible()
  const t = () => page.evaluate(() => (window.__ne.director.jump as { state: { clock: number } }).state.clock), a = await t(); await adv(page, 1); expect(await t()).toBe(a); await page.getByRole('button', { name: 'Beenden' }).click(); await expect(page.getByText('nicht gewertet')).toBeVisible(); await page.getByRole('button', { name: 'Ohne Ergebnis beenden' }).click(); await expect(page.locator('#career')).toBeVisible(); await clean(page)
})
test('taps and keys start the run, time the take-off and set the telemark', async ({ page, isMobile }) => {
  await boot(page); await page.evaluate(() => window.__ne.game().setting({ takeoff: 'tap' })); await openFromMenu(page, 'Training'); await page.getByRole('button', { name: 'Auf die Schanze' }).click(); await loaded(page); await page.waitForFunction(() => window.__ne.director.jump); await adv(page, 2)
  type Hud = { stage: string; phase: string; eta: number; ttg: number; mode: string; timing: number }; const hud = () => page.evaluate(() => (window.__ne.director.jump as { hud: Hud }).hud)
  const until = (k: 'eta' | 'ttg', v: number) => page.evaluate(([q, x]) => { const d = window.__ne.director as unknown as { jump: { hud: Hud; update: (s: number) => void } }; for (let i = 0; i < 1800 && d.jump.hud[q as 'eta'] > (x as number); i++) d.jump.update(1 / 60) }, [k, v] as const)
  const press = async () => { if (!isMobile) { await page.keyboard.press('Space'); return } const r = (await page.locator('[data-pad=push]').boundingBox())!; await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2) }
  await press(); await adv(page, 0.05); expect((await hud()).stage).toBe('run'); await until('eta', 0.02); await press(); await adv(page, 0.4); const h = await hud(); expect(h.phase).toBe('flight'); expect(Math.abs(h.timing)).toBeLessThan(0.06)
  await until('ttg', 0.02); await press(); await adv(page, 0.1); expect((await hud()).mode).toBe('telemark'); await jump(page); await adv(page, 0.3); await expect(page.locator('.dcard').first()).toContainText('Telemark'); await clean(page)
})
test('the race answers to touch: pace, brake and pause', async ({ page, isMobile }) => {
  test.skip(!isMobile); await boot(page); await page.evaluate(() => window.__ne.game().setting({ scheme: 'beat' })); await openFromMenu(page, 'Training'); await page.locator('.tabs button', { hasText: 'Bestenjagd' }).click(); await page.locator('main .cols section').last().locator('.pick button').first().click(); await loaded(page); await page.waitForFunction(() => window.__ne.director.race); await adv(page, 9)
  await page.getByRole('button', { name: 'Sprint', exact: true }).tap(); await adv(page, 2); const r = () => page.evaluate(() => { const m = (window.__ne.director.race as { me: { input: { pace: number }; dist: number } }).me; return [m.input.pace, m.dist] }); expect((await r())[0]).toBe(1); expect((await r())[1]).toBeGreaterThan(5); await page.getByRole('button', { name: 'Pause' }).tap(); await expect(page.getByRole('dialog', { name: 'Pause' })).toBeVisible(); await page.locator('#resume').tap(); await adv(page, 0.5); await clean(page)
})
test('all formats can be finished from the menu', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop'); await boot(page)
  for (const f of ['Zwei Sprünge', 'Compact', 'Massenstart', 'Prolog', 'Elimination', 'Team', 'Teamsprint', 'Mixed', 'Skispringen', 'Langlauf']) {
    await openFromMenu(page, 'Schneller Wettbewerb'); await page.getByRole('button', { name: 'Weiter', exact: true }).click(); await page.locator('.tabs button', { hasText: 'Format und Wetter' }).click(); await page.locator('.fcard', { has: page.locator('b', { hasText: new RegExp(`^${f}$`) }) }).click(); await page.locator('#start').click(); await loaded(page)
    for (let i = 0; i < 12 && (await page.getByRole('button', { name: 'Simulieren' }).count()); i++) { await page.getByRole('button', { name: 'Simulieren' }).click(); await page.waitForTimeout(60) }
    await next(page); await expect(page.locator('main'), f).toContainText('gewinnt'); await next(page); await expect(page.locator('#career')).toBeVisible()
  }
  await clean(page)
})
