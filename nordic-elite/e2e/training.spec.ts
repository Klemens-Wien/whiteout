import { expect, test, type Page } from '@playwright/test'
import { adv, boot, clean, jump, loaded, openFromMenu, race } from './util.ts'

const tab = (page: Page, name: string) => page.locator('.tabs button', { hasText: name }).click()
const ready = (page: Page, kind: 'jump' | 'race') => page.waitForFunction((k) => window.__ne.director[k as 'jump'], kind)

test('a jump unit at the Kulm: only the take-off, evaluation, next jump, log book', async ({ page }) => {
  await boot(page); await openFromMenu(page, 'Training'); await page.locator('.place', { hasText: 'Kulm' }).click(); await page.getByRole('button', { name: 'Absprung', exact: true }).click()
  await expect(page.locator('.foot')).toContainText('Kulm, HS 235'); await page.locator('#start').click(); await loaded(page); await ready(page, 'jump')
  await jump(page); await adv(page, 0.3); const result = page.locator('[data-ui=drillresult]'); await expect(result).toContainText('Fehlerfrei'); await expect(result).toContainText('Absprung')
  await page.locator('#next').click(); await adv(page, 0.2); expect(await page.evaluate(() => (window.__ne.director.jump as { hud: { coached: boolean } }).hud.coached)).toBe(true)
  await jump(page); await adv(page, 0.3); await expect(page.locator('.dlog li')).toHaveCount(2); await page.getByRole('button', { name: 'Beenden' }).click()
  await tab(page, 'Trainingsbuch'); await expect(page.locator('main tbody tr')).toHaveCount(2); await clean(page)
})
test('a section of the loop twice, the second time against the own run', async ({ page }) => {
  await boot(page); await openFromMenu(page, 'Training'); await tab(page, 'Langlauftraining'); await page.locator('.place', { hasText: 'Kulm' }).click(); await page.locator('.sections button', { hasText: 'Abfahrt' }).click(); await page.locator('#start').click(); await loaded(page); await ready(page, 'race')
  const result = page.locator('[data-ui=drillresult]'); await race(page); await adv(page, 2); await expect(result).toContainText('Erste Zeit'); await page.locator('#next').click(); await adv(page, 0.2)
  expect(await page.evaluate(() => !!(window.__ne.director.race as { setup: { ghost?: object } }).setup.ghost)).toBe(true); await race(page); await adv(page, 2); await expect(result).toContainText('Zur Bestzeit'); await clean(page)
})
