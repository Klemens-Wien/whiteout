/**
 * Records screenshots and video of the running game in a visible browser window on a real graphics card.
 *   npm run dev            (first terminal)
 *   npm run film           (second terminal)  results: wip/film/
 * Options: BASE=http://localhost:5190/ QUALITY=ultra CHANNEL=chrome
 */
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { install } from './bot.mjs'

const { chromium } = createRequire(import.meta.url)('@playwright/test')
const BASE = process.env.BASE ?? 'http://localhost:5190/', QUALITY = process.env.QUALITY ?? 'high', CHANNEL = process.env.CHANNEL ?? 'chrome'
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'wip', 'film'), SIZE = { width: 1280, height: 720 }
const LOAD_TIMEOUT = 90_000

mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch({ headless: false, channel: CHANNEL })
const context = await browser.newContext({ viewport: SIZE, deviceScaleFactor: 2, recordVideo: { dir: OUT, size: SIZE } }), page = await context.newPage()
page.on('pageerror', (e) => console.log('Fehler im Spiel:', e.message))
let count = 0
const shot = async (name) => { const file = `${String(++count).padStart(2, '0')}-${name}.png`; await page.screenshot({ path: join(OUT, file) }); console.log(file) }
const wait = (seconds) => page.waitForTimeout(seconds * 1000)
const loaded = () => page.waitForFunction(() => window.__ne.director.stage?.venue && !window.__ne.game().loading, null, { timeout: LOAD_TIMEOUT })
const open = async (screen, tab = '') => { await page.evaluate(([s, t]) => window.__ne.game().go(s, t), [screen, tab]); await wait(0.6); await loaded(); await wait(2.5) }

await page.goto(`${BASE}?test`)
await page.waitForFunction(() => window.__ne, null, { timeout: LOAD_TIMEOUT })
const card = await page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl2'), info = gl?.getExtension('WEBGL_debug_renderer_info'); return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unbekannt' })
console.log('Grafik:', card)
if (/swiftshader|llvmpipe|software/i.test(card)) { console.log('Abbruch: Dieser Browser rechnet ohne Grafikkarte. Solche Bilder zeigen das Spiel nicht richtig.'); await browser.close(); process.exit(1) }
await page.evaluate((quality) => window.__ne.game().setting({ quality }), QUALITY)
await loaded(); await install(page); await wait(3)

await shot('hauptmenue')
await open('modes'); await shot('spielen')
await open('venues'); await shot('orte')
for (const id of ['ruka', 'granasen', 'ramsau', 'seefeld']) { await open('venues', id); await shot(`schanze-${id}`); await open('venues', `${id}:race`); await wait(4); await shot(`loipe-${id}`) }
await open('athletes'); await page.locator('.rows button').first().click(); await wait(3); await shot('athlet')
await open('settings', 'ctl'); await shot('steuerung')

await page.evaluate(() => { window.__stop = window.__bot.drive(); void window.__ne.quick({ venue: 'granasen', hill: 0, format: 'gundersen', weather: 'sun', cup: 'world' }) })
await wait(1); await loaded(); await wait(2); await shot('bewerb')
await page.locator('#next').click(); await loaded()
const phase = (name) => page.waitForFunction((p) => window.__ne.director.jump?.hud.phase === p, name, { timeout: LOAD_TIMEOUT })
await phase('inrun'); await wait(3); await shot('anlauf'); await phase('flight'); await wait(1.4); await shot('flug'); await phase('outrun'); await wait(0.6); await shot('landung')
await page.locator('#next').click({ timeout: LOAD_TIMEOUT }); await wait(1.5); await shot('ergebnis-springen')
await page.locator('#next').click(); await loaded(); await page.waitForFunction(() => window.__ne.director.race?.hud.stage === 'run', null, { timeout: LOAD_TIMEOUT })
for (let i = 1; i <= 5; i++) { await wait(9); await shot(`rennen-${i}`); await page.keyboard.press('KeyC') }
await page.waitForFunction(() => window.__ne.director.race?.hud.stage === 'finish', null, { timeout: 600_000 }); await wait(1); await shot('ziel')
await page.waitForFunction(() => !window.__ne.director.race, null, { timeout: 120_000 }); await wait(1); await shot('ergebnis-rennen')
await page.locator('#next').click(); await loaded(); await wait(11); await shot('siegerehrung')
await context.close(); await browser.close()
console.log(`Fertig. Bilder und Video liegen in ${OUT}`)
