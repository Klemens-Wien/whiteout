// node tools/drive.mjs <w> <h> <out-prefix> <steps-file.mjs> [touch]   steps: export default async ({ page, shot, adv, ne }) => {}
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
const { chromium } = createRequire(import.meta.url)('@playwright/test')
const [, , w, h, out, file, touch] = process.argv
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const ctx = await b.newContext({ viewport: { width: +w, height: +h }, hasTouch: !!touch, isMobile: !!touch, deviceScaleFactor: 1 }), page = await ctx.newPage()
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader|GL Driver/i.test(m.text())) console.log(m.type(), m.text().slice(0, 600)) })
page.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 600), (e.stack ?? '').split('\n').slice(1, 4).join(' | ')))
const t0 = Date.now(), shot = async (n) => { await page.screenshot({ path: `${out}${n}.png` }); console.log('shot', n, ((Date.now() - t0) / 1000).toFixed(1) + 's') }
const adv = (s, step) => page.evaluate(([a, q]) => window.__ne.director.advance(a, q), [s, step ?? 1 / 60])
page.setDefaultTimeout(6000)
const base = process.env.BASE ?? 'http://localhost:5190/'
await page.goto(`${base}?test${touch ? '&touch' : ''}${process.env.Q ? '&' + process.env.Q : ''}`)
await page.waitForFunction(() => window.__ne, null, { timeout: 30000 })
if (process.env.SAVE) { await page.evaluate((s) => localStorage.setItem('nordic-elite.save', s), process.env.SAVE); await page.reload(); await page.waitForFunction(() => window.__ne) }
await page.evaluate((q) => { window.__ne.game().setting({ quality: q }) }, process.env.GQ ?? 'low')
const loaded = () => page.waitForFunction(() => window.__ne.director.stage?.venue && !window.__ne.game().loading, null, { timeout: 45000 })
await loaded(); await page.evaluate(() => { window.__ne.director.manual = true })
try { const m = await import(pathToFileURL(file).href); await m.default({ page, shot, adv, loaded }) } catch (e) { console.log('FAIL', e.message.slice(0, 700)); await shot('fail') }
await b.close()
