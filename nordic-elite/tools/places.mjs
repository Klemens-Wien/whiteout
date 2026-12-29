// node tools/places.mjs [venue ...]   needs `npm run dev` on port 5190. Opens a visible window and saves the pictures of the
// selection pages to wip/places/<venue>.png. Then: python3 tools/assets/pack_places.py
// WIDE=1 node tools/places.mjs kulm   takes the large picture of the page "Spielen", saved as kulm_wide.png
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('@playwright/test')
const wide = Boolean(process.env.WIDE), wanted = process.argv.slice(2), OUT = 'wip/places', SETTLE = 6
mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch({ headless: false, channel: process.env.CHANNEL ?? 'chrome' }), page = await browser.newPage({ viewport: wide ? { width: 1600, height: 900 } : { width: 640, height: 360 } })
page.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 800)))
await page.addInitScript(() => localStorage.setItem('nordic-elite.save', JSON.stringify({ v: 1, settings: { quality: 'high' } })))
await page.goto('http://localhost:5190/?test')
await page.waitForFunction(() => window.__ne?.director.stage?.venue && !window.__ne.game().loading, null, { timeout: 60000 })
await page.evaluate(() => { window.__ne.director.manual = true })
const all = await page.evaluate(async () => (await import('/src/data/venues.ts')).VENUES.map((v) => v.id))
for (const id of wanted.length ? wanted : all) {
  const url = await page.evaluate(async ({ id, settle }) => {
    const { director } = window.__ne, { venueById, rollConditions } = await import('/src/data/venues.ts'), venue = venueById(id), day = rollConditions(venue, 7), night = id === 'lumivaara'
    await director.venue(venue, { ...day, weather: night ? 'night' : 'sun', hour: night ? 19 : 11, tempC: Math.min(-3, day.tempC), wind: { mean: 0.6, gust: 0.5, cross: 0.4 } }, 'jump')
    director.show.side = 0; director.show.hillShot(); director.advance(settle, 1 / 10)
    return director.stage.gl.domElement.toDataURL('image/png')
  }, { id, settle: SETTLE })
  writeFileSync(`${OUT}/${id}${wide ? '_wide' : ''}.png`, Buffer.from(url.split(',')[1], 'base64')); console.log(id)
}
await browser.close()
