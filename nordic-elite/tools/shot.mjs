// node tools/shot.mjs <url-path> <out.png> [w] [h] [scale]
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('@playwright/test')
const [, , path, out, w = 1600, h = 900, scale = 1] = process.argv
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +scale })
p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text())) console.log(m.type(), m.text().slice(0, 1200)) })
p.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 800)))
await p.goto('http://localhost:5190/' + path)
await p.waitForFunction(() => document.title === 'ready', null, { timeout: 30000 }).catch(() => console.log('timeout'))
 await p.screenshot({ path: out }); await b.close()
