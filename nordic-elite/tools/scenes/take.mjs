// node tools/scenes/take.mjs <shots|places> [name ...]   needs `npm run dev` on port 5190. Opens a visible window, puts the
// scenes of shots.json or places.json together in the running game and saves them to wip/scenes/<shots|places>/<name>.png.
// Then: python3 tools/assets/pack_scenes.py
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('@playwright/test'), here = new URL('.', import.meta.url)
const [set = 'shots', ...wanted] = process.argv.slice(2), shots = JSON.parse(readFileSync(new URL(`${set}.json`, here))), OUT = `wip/scenes/${set}`
mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch({ headless: false, channel: process.env.CHANNEL ?? 'chrome' }), page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
page.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 800)))
await page.addInitScript(() => localStorage.setItem('nordic-elite.save', JSON.stringify({ v: 1, settings: { quality: 'high' } })))
await page.goto('http://localhost:5190/?test')
await page.waitForFunction(() => window.__ne?.director.stage?.venue && !window.__ne.game().loading, null, { timeout: 60000 })
await page.evaluate(() => { window.__ne.director.manual = true }); await page.addScriptTag({ path: new URL('compose.js', here).pathname })
for (const name of wanted.length ? wanted : Object.keys(shots)) {
  const url = await page.evaluate((shot) => window.__scene(shot), shots[name])
  writeFileSync(`${OUT}/${name}.png`, Buffer.from(url.split(',')[1], 'base64')); console.log(name)
}
await browser.close()
