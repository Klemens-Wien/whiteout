import { expect, test } from '@playwright/test'
import { adv, boot, clean, playEvent } from './util.ts'

test('create an athlete, train, compete, reload and go on', async ({ page }) => {
  await boot(page); await page.locator('#career').click(); await page.locator('#first').fill('Mira'); await page.locator('#last').fill('Hallstein'); await page.getByRole('button', { name: 'Frauen' }).click(); for (let i = 0; i < 3; i++) { await page.locator('#next').click(); await adv(page, 0.3) } await page.locator('#begin').click()
  await expect(page.locator('h1').first()).toHaveText('Mira Hallstein'); await page.locator('#week').click(); await expect(page.locator('main')).toContainText('Woche 2'); await page.getByRole('button', { name: 'Bis zum Start' }).click(); await expect(page.locator('#next')).toBeVisible({ timeout: 30_000 })
  await page.locator('#next').click(); await playEvent(page); await page.locator('#next').click(); await expect(page.locator('h1').first()).toHaveText('Mira Hallstein'); await expect(page.locator('main')).toContainText('Nationale Meisterschaft')
  const c = () => page.evaluate(() => { const q = (window.__ne.game() as never as { save: { career: { xp: number; week: number; results: { rank: number }[] } } }).save.career; return [q.xp, q.week, q.results.length] }), before = await c(); expect(before[2]).toBe(1); expect(before[0]).toBeGreaterThan(0); await page.waitForTimeout(700); await boot(page); expect(await c()).toEqual(before); await expect(page.locator('#career')).toContainText('Hallstein'); await clean(page)
})
test('a World Cup season keeps its table', async ({ page }) => {
  await boot(page); await page.getByRole('button', { name: 'Weltcup', exact: true }).click(); await page.getByRole('button', { name: 'Beginnen' }).click(); await expect(page.locator('main')).toContainText('Weltcup'); await page.getByRole('button', { name: 'Simulieren' }).click(); await page.waitForTimeout(400)
  const s = await page.evaluate(() => { const q = (window.__ne.game() as never as { save: { series: { index: number; points: Record<string, number> } } }).save.series; return [q.index, Object.keys(q.points).length] }); expect(s[0]).toBe(1); expect(s[1]).toBeGreaterThan(20); await clean(page)
})
