import { expect, test } from '@playwright/test'
import { adv, boot, clean, openFromMenu } from './util.ts'

const MENU: [button: string, title: string | RegExp][] = [['Spielen', 'Spielen'], ['Weltcup', 'Weltcup'], ['Schneller Wettbewerb', /Ort wählen$/], ['Teamwettbewerb', 'Wettbewerbe'], ['Athleten', 'Athleten'], ['Austragungsorte', 'Austragungsorte'], ['Statistiken', 'Statistiken'], ['Einstellungen', 'Einstellungen']]
const MODES: [button: string, title: string | RegExp][] = [['Training', 'Training'], ['Steuerung üben', 'Steuerung üben'], ['Ranglisten', 'Ranglisten']]
test('every menu opens, has content, fits the screen and leads back', async ({ page }) => {
  await boot(page)
  for (const [button, m] of [...MENU, ...MODES]) {
    await openFromMenu(page, button); await expect(page.locator('h1').first()).toHaveText(m); const tabs = page.locator('.tabs button'), n = Math.max(1, await tabs.count())
    for (let i = 0; i < n; i++) {
      if (await tabs.count()) await tabs.nth(i).click()
      expect((await page.locator('main').innerText()).length, `${m} ${i}`).toBeGreaterThan(40); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${m} ${i} overflows`).toBeLessThanOrEqual(0)
      const small = await page.evaluate(() => [...document.querySelectorAll('main button, main select, main input:not([type=range])')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.height < 40 }).map((e) => e.textContent)); expect(small, `${m} ${i} small targets`).toEqual([])
      const cut = await page.evaluate(() => [...document.querySelectorAll('main .btn, main .foot > *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth + 1 || r.left < -1) }).length); expect(cut, `${m} ${i} cut off`).toBe(0)
    }
    await page.evaluate(() => (window.__ne.game() as never as { go: (s: string) => void }).go('home')); await expect(page.locator('#career')).toBeVisible()
  }
  await page.getByRole('button', { name: 'So wird gespielt' }).click(); await expect(page.locator('h1').first()).toHaveText('So wird gespielt'); await adv(page, 0.5); await clean(page)
})
test('settings are kept after a reload', async ({ page }) => {
  await boot(page); await openFromMenu(page, 'Einstellungen'); await page.locator('.tabs button', { hasText: 'Steuerung' }).click(); await page.locator('.seg button', { hasText: 'Touch' }).click(); await page.getByRole('switch', { name: /Linkshändig/ }).click(); await page.waitForTimeout(700); await boot(page)
  await openFromMenu(page, 'Einstellungen'); await page.locator('.tabs button', { hasText: 'Steuerung' }).click(); await page.locator('.seg button', { hasText: 'Touch' }).click(); await expect(page.getByRole('switch', { name: /Linkshändig/ })).toHaveAttribute('aria-checked', 'true'); await clean(page)
})
