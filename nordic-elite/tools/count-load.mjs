// Plays one real event on the finished build and prints triangles, draw calls and graphics memory of every scene.
// npm run build && npm run preview, then: node tools/count-load.mjs <low|medium|high|ultra> <venue> <sun|cloud|snow|dusk> [width] [height]
// The table in docs/GRAPHICS.md comes from here. Opens a visible window.
import { chromium } from '@playwright/test'

const [, , quality = 'medium', venue = 'ramsau', weather = 'sun', width = '844', height = '390'] = process.argv
const PAGE = 'http://localhost:5191/?test'

/** Runs inside the page before the game: notes the size of every texture and buffer handed to the graphics card. */
function watchMemory(level) {
  localStorage.setItem('nordic-elite.save', JSON.stringify({ v: 1, settings: { quality: level } }))
  const wait = setInterval(() => { if (window.__ne) { window.__ne.director.manual = true; clearInterval(wait) } }, 20)
  const gl = WebGL2RenderingContext.prototype, textures = new Map(), targets = new Map()
  const BYTES = { 0x8229: 1, 0x822b: 2, 0x881a: 8, 0x8814: 16, 0x81a5: 2, 0x8cad: 8, 0x822d: 2, 0x8230: 8 }, BINDING = { 0x0de1: 0x8069, 0x8513: 0x8514, 0x8c1a: 0x8c1d, 0x806f: 0x806a }
  const wrap = (name, note) => { const original = gl[name]; gl[name] = function (...a) { note(this, a); return original.apply(this, a) } }
  const size = (format, w, h, levels) => w * h * (BYTES[format] ?? 4) * (levels > 1 ? 4 / 3 : 1)
  wrap('texStorage2D', (g, [t, levels, format, w, h]) => textures.set(g.getParameter(BINDING[t]), size(format, w, h, levels) * (t === 0x8513 ? 6 : 1)))
  wrap('texStorage3D', (g, [t, levels, format, w, h, d]) => textures.set(g.getParameter(BINDING[t]), size(format, w, h, levels) * d))
  wrap('texImage2D', (g, a) => { if (a[1] === 0 && a.length >= 9) textures.set(g.getParameter(BINDING[a[0]] ?? 0x8514), size(a[2], a[3], a[4], 1)) })
  wrap('deleteTexture', (_, [t]) => textures.delete(t))
  wrap('deleteRenderbuffer', (_, [b]) => targets.delete(b))
  wrap('renderbufferStorageMultisample', (g, [, samples, format, w, h]) => targets.set(g.getParameter(0x8ca7), size(format, w, h, 1) * Math.max(1, samples)))
  wrap('renderbufferStorage', (g, [, format, w, h]) => targets.set(g.getParameter(0x8ca7), size(format, w, h, 1)))
  window.__memory = { textures, targets }
}

/** Runs inside the page: moves the scene on and counts one frame. */
function countFrame(seconds) {
  const { director } = window.__ne, gl = director.stage.gl, megabytes = (m) => Math.round([...m.values()].reduce((a, b) => a + b, 0) / 1048576)
  director.advance(seconds, 1 / 30); gl.info.autoReset = false; gl.info.reset(); director.advance(1 / 30, 1 / 30); gl.info.autoReset = true
  return { triangles: gl.info.render.triangles, calls: gl.info.render.calls, textures: gl.info.memory.textures, textureMB: megabytes(window.__memory.textures), targetMB: megabytes(window.__memory.targets) }
}

const browser = await chromium.launch({ headless: false })
const page = await browser.newPage({ viewport: { width: Number(width), height: Number(height) } })
page.on('pageerror', (e) => console.log('page error:', e.message))
await page.addInitScript(watchMemory, quality)
const ready = async () => { await page.waitForTimeout(300); await page.waitForFunction(() => window.__ne?.director.stage?.venue && !window.__ne.game().loading, null, { timeout: 90000 }); await page.waitForTimeout(600) }
const report = async (scene, seconds) => console.log(quality, scene, JSON.stringify(await page.evaluate(countFrame, seconds)))

await page.goto(PAGE); await ready(); await report('menu', 3)
await page.evaluate((o) => window.__ne.quick({ ...o, hill: 0, format: 'gundersen', cup: 'world', seed: 7 }), { venue, weather }); await ready()
await page.evaluate(() => window.__ne.flow.proceed()); await report('jump', 7)
await page.evaluate(() => { window.__ne.flow.simulateStage(); window.__ne.flow.proceed() }); await ready(); await report('race', 14)
await page.evaluate(() => { window.__ne.flow.simulateStage(); window.__ne.flow.proceed() }); await ready(); await report('podium', 9)
await browser.close()
