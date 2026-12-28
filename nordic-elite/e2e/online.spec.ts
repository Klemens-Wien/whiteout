import { expect, test, type Page } from '@playwright/test'
import { adv, boot, clean, jump, loaded, race } from './util.ts'

const profile = async (page: Page, name: string) => { await page.getByRole('button', { name: 'Ranglisten' }).click(); await page.locator('.tabs button', { hasText: 'Online' }).click(); await page.locator('#nick').fill(name); await page.locator('#register').click(); await expect(page.getByRole('heading', { name: 'Weltrangliste' })).toBeVisible() }
test('a jump reaches the world ranking and comes back as a code', async ({ page }, info) => {
  await boot(page); await profile(page, `Jump ${info.project.name.slice(-9)}`); await page.getByRole('button', { name: 'Hier springen' }).click(); await loaded(page); await jump(page); await adv(page, 0.5); await page.getByRole('button', { name: /Online/ }).click(); await expect(page.getByText(/Weltrangliste: Platz \d/)).toBeVisible()
  await page.getByRole('button', { name: 'Beenden' }).click(); await page.getByRole('button', { name: 'Zurück' }).first().click(); await page.getByRole('button', { name: 'Ranglisten' }).click(); await page.locator('.tabs button', { hasText: 'Online' }).click(); await expect(page.locator('.rows').first()).toContainText('Jump'); await clean(page)
})
test('two players race live against each other', async ({ browser }, info) => {
  test.skip(info.project.name !== 'desktop'); test.setTimeout(120_000); const ctx = [await browser.newContext({ viewport: { width: 640, height: 360 } }), await browser.newContext({ viewport: { width: 640, height: 360 } })], [a, b] = (await Promise.all(ctx.map((c) => c.newPage()))) as [Page, Page]
  await Promise.all([boot(a).then(() => profile(a, 'Live Eins')), boot(b).then(() => profile(b, 'Live Zwei'))]); await a.locator('select').first().selectOption('race:adlerjoch:1'); await a.locator('#room-new').click(); await expect(a.locator('h1').first()).toHaveText(/^Raum /); const code = (await a.locator('h1').first().textContent())!.replace('Raum ', ''); expect(code).toMatch(/^[A-Z2-9]{5}$/)
  await b.locator('#room-code').fill(code); await b.locator('#room-join').click(); await expect(a.locator('main')).toContainText('Live Zwei'); await b.locator('#ready').click(); await expect(a.locator('#go')).toBeEnabled(); await a.locator('#go').click()
  await Promise.all([a, b].map((p) => p.waitForFunction(() => window.__ne.director.race))); await a.waitForTimeout(6500); await adv(a, 5); await adv(b, 5); await adv(a, 3); await a.waitForTimeout(400); await adv(b, 0.5)
  const seen = await b.evaluate(() => (window.__ne.director.race as { others: number[] }).others[0]); expect(seen).toBeGreaterThan(1); await race(a); await race(b); await adv(a, 12); await adv(b, 12); await Promise.all([a, b].map((p) => expect(p.locator('main')).toContainText('Alle im Ziel', { timeout: 15_000 }))); await clean(a); await clean(b); await Promise.all(ctx.map((c) => c.close()))
})
