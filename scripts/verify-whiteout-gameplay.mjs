import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const baseUrl = process.env.WHITEOUT_URL || process.argv[2] || 'http://127.0.0.1:5175'
const output = 'wip/whiteout/gameplay-verification'
const errors = []
const checks = []
let page
let browser

function pass(name, detail = {}) {
  checks.push({ name, ...detail })
  process.stdout.write(`PASS ${name}\n`)
}

const state = () => page.evaluate(() => window.__WHITEOUT.snapshot())
const waitState = (predicate, timeout = 10000) => page.waitForFunction(predicate, undefined, { timeout })

async function capture(name) {
  await page.screenshot({ path: `${output}/${name}.png` })
  assert.equal(errors.length, 0, errors.join('\n'))
}

async function startCourse(map) {
  await page.getByTestId(`course-${map}`).click()
  await page.getByTestId('drop-in').click()
  await page.getByTestId('ride-hud').waitFor()
  await waitState(() => window.__WHITEOUT.snapshot().z > 5)
  assert.equal((await state()).map, map)
}

async function returnToMenu() {
  const current = await state()
  if (current.phase === 'playing') await page.getByRole('button', { name: 'Pause run', exact: true }).click()
  if ((await state()).phase === 'paused') await page.getByRole('button', { name: 'Back to the mountains', exact: true }).click()
  else if ((await state()).phase === 'finished') await page.getByRole('button', { name: 'Choose a mountain', exact: true }).click()
  await page.getByTestId('mountain-menu').waitFor()
}

async function inspectRenderer() {
  const renderer = await page.evaluate(() => {
    const context = window.__WHITEOUT_RENDER.gl.getContext()
    const extension = context.getExtension('WEBGL_debug_renderer_info')
    return { renderer: context.getParameter(extension?.UNMASKED_RENDERER_WEBGL ?? context.RENDERER), version: context.getParameter(context.VERSION) }
  })
  assert.ok(!/swiftshader|llvmpipe|software rasterizer/i.test(renderer.renderer), `A real GPU is required: ${renderer.renderer}`)
  pass('Visible Chromium uses a hardware WebGL renderer', renderer)
}

async function verifyJumpAndLanding() {
  await startCourse('alpine')
  await page.keyboard.down('Space')
  await waitState(() => window.__WHITEOUT.snapshot().charge > 0.8)
  await capture('02-charged-jump')
  await page.keyboard.up('Space')
  await waitState(() => !window.__WHITEOUT.snapshot().grounded)
  await page.keyboard.down('e')
  await page.keyboard.down('z')
  await page.waitForTimeout(620)
  await capture('03-spin-and-indy')
  await page.keyboard.up('e')
  await page.keyboard.up('z')
  await waitState(() => window.__WHITEOUT.snapshot().grounded && window.__WHITEOUT.snapshot().score > 0)
  const landed = await state()
  assert.ok(landed.score >= 580, `Expected spin + grab + clean landing; received ${landed.score}`)
  assert.equal(landed.wipeouts, 0)
  await capture('04-banked-landing')
  pass('Actual charge/release, spin and grab controls produce a banked landing', { score: landed.score, tricks: landed.totalTricks })
}

async function verifyPauseAndRestart() {
  await page.keyboard.press('Escape')
  await page.getByRole('dialog', { name: 'TAKE A BREATHER.' }).waitFor()
  const paused = await state()
  await page.waitForTimeout(600)
  const frozen = await state()
  assert.equal(frozen.z, paused.z)
  assert.equal(frozen.elapsed, paused.elapsed)
  await capture('05-pause')
  await page.keyboard.press('Escape')
  await waitState(() => window.__WHITEOUT.snapshot().phase === 'playing')
  const resumed = await state()
  await page.waitForTimeout(150)
  assert.ok((await state()).z > resumed.z)
  await page.keyboard.press('r')
  const restarted = await state()
  assert.ok(restarted.elapsed < 0.25)
  assert.equal(restarted.score, 0)
  pass('Escape pauses without movement, resumes, and R creates a fresh run')
  await page.evaluate(() => { const until = performance.now() + 450; while (performance.now() < until) { /* Intentional scheduling-stall fixture. */ } })
  await waitState(() => window.__WHITEOUT.snapshot().phase === 'paused')
  const stalled = await state()
  await page.waitForTimeout(250)
  assert.equal((await state()).z, stalled.z)
  await page.getByTestId('resume-run').click()
  pass('A long scheduling stall opens the recovery pause without catch-up movement')
}

async function verifyCollisionFrame() {
  await page.getByRole('button', { name: 'Pause run', exact: true }).click()
  await page.evaluate(async () => {
    const { createRider } = await import('/src/features/snowboarding/systems/simulation.ts')
    const { terrainHeight, obstaclesNear } = await import('/src/features/snowboarding/systems/terrain.ts')
    const obstacle = obstaclesNear(70, 800, 'alpine', 101)[0]
    if (!obstacle) throw new Error('The collision fixture has no obstacle')
    const fixture = createRider('alpine', 101)
    Object.assign(fixture, { x: obstacle.x, z: obstacle.z, y: terrainHeight(obstacle.x, obstacle.z, 'alpine', 101), score: 8000, pending: 600, multiplier: 5, elapsed: 3, invulnerable: 0 })
    window.__WHITEOUT.patch(fixture)
  })
  await page.getByTestId('resume-run').click()
  await waitState(() => window.__WHITEOUT.snapshot().crashTimer > 0)
  const crash = await state()
  assert.equal(crash.score, 0)
  assert.equal(crash.pending, 0)
  assert.equal(crash.multiplier, 1)
  await page.getByText('Score cleared. Dust off. Drop back in.').waitFor()
  assert.equal(await page.getByTestId('run-score').textContent(), '0')
  await capture('06-wipeout-score-cleared')
  await waitState(() => window.__WHITEOUT.snapshot().crashTimer === 0)
  assert.ok((await state()).invulnerable > 0)
  pass('Declared collision fixture renders the wipeout, clears the full HUD score and recovers')
}

async function verifyFullFiniteRun() {
  await page.keyboard.press('r')
  await page.keyboard.down('Shift')
  process.stdout.write('RIDING A complete Alpine Rush run through the normal fixed-step loop\n')
  await waitState(() => window.__WHITEOUT.snapshot().phase === 'finished', 90000)
  await page.keyboard.up('Shift')
  await page.getByRole('dialog', { name: 'WHAT A RUN.' }).waitFor()
  const finished = await state()
  assert.ok(finished.distance >= 1800)
  assert.equal(finished.wipeouts, 0)
  assert.ok(finished.elapsed > 30 && finished.elapsed < 90)
  await capture('07-full-course-results')
  pass('A full unmodified Alpine Rush run reaches results through real riding', { distance: finished.distance, score: finished.score, elapsed: finished.elapsed })
  await page.getByRole('button', { name: 'Choose a mountain', exact: true }).click()
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('whiteout-v1')))
  assert.ok(saved.records.alpine.time > 0)
  pass('Completed run results persist on the device')
}

async function verifyDestinations() {
  for (const map of ['bluehour', 'blackdiamond']) {
    await startCourse(map)
    await capture(`08-map-${map}`)
    await returnToMenu()
    pass(`Actual menu selection starts ${map}`)
  }
  await page.getByTestId('course-infinite').click()
  await page.getByLabel(/MOUNTAIN SEED/).fill('8675309')
  await page.getByTestId('drop-in').click()
  await waitState(() => window.__WHITEOUT.snapshot().z > 5)
  assert.equal((await state()).seed, 8675309)
  await capture('09-infinite-start')
  await page.getByRole('button', { name: 'Pause run', exact: true }).click()
  await page.evaluate(async () => {
    const { terrainHeight } = await import('/src/features/snowboarding/systems/terrain.ts')
    const current = window.__WHITEOUT.snapshot()
    window.__WHITEOUT.patch({ x: 960, z: 12000, y: terrainHeight(960, 12000, 'infinite', current.seed), distance: 12000, grounded: true, speed: 30, invulnerable: 3, vx: 0, vy: 0 })
  })
  await page.getByTestId('resume-run').click()
  await page.keyboard.down('d')
  await page.waitForTimeout(800)
  await page.keyboard.up('d')
  const far = await state()
  assert.ok(far.z > 12010 && far.x > 962)
  assert.equal(far.phase, 'playing')
  const rendered = await page.evaluate(() => ({ calls: window.__WHITEOUT_RENDER.gl.info.render.calls, geometries: window.__WHITEOUT_RENDER.gl.info.memory.geometries, camera: window.__WHITEOUT_RENDER.camera.position.toArray() }))
  assert.ok(rendered.camera.every(Number.isFinite))
  assert.ok(rendered.geometries < 500, `Streaming allocated ${rendered.geometries} geometries`)
  await capture('10-infinite-distant-streaming')
  pass('Seeded Infinite renders and accepts controls at a distant lateral/downhill fixture', rendered)
}

async function verifyNarrowTouch() {
  await returnToMenu()
  await page.setViewportSize({ width: 390, height: 844 })
  await capture('11-narrow-menu')
  await startCourse('alpine')
  const jump = page.getByRole('button', { name: 'Hold and release to jump', exact: true })
  await jump.waitFor({ state: 'visible' })
  const box = await jump.boundingBox()
  assert.ok(box && box.x >= 0 && box.x + box.width <= 391 && box.y + box.height <= 845)
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await waitState(() => window.__WHITEOUT.snapshot().charge > 0.7)
  await page.mouse.up()
  await waitState(() => !window.__WHITEOUT.snapshot().grounded)
  await capture('12-narrow-touch-jump')
  pass('Narrow layout keeps the touch jump visible and pointer hold/release launches the rider')
}

try {
  await mkdir(output, { recursive: true })
  browser = await chromium.launch({ headless: false, executablePath: '/usr/lib/chromium/chromium', args: ['--enable-features=UseOzonePlatform', '--ozone-platform=wayland'] })
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.on('pageerror', error => errors.push(`PAGE: ${error.message}`))
  page.on('console', message => { if (message.type() === 'error') errors.push(`CONSOLE: ${message.text()}`) })
  await page.goto(baseUrl, { waitUntil: 'load' })
  await page.getByTestId('mountain-menu').waitFor({ timeout: 45000 })
  await page.waitForFunction(() => window.__WHITEOUT_RENDER, undefined, { timeout: 45000 })
  await inspectRenderer()
  await capture('01-menu')
  await verifyJumpAndLanding()
  await verifyPauseAndRestart()
  await verifyCollisionFrame()
  await verifyFullFiniteRun()
  await verifyDestinations()
  await verifyNarrowTouch()
  assert.equal(errors.length, 0, errors.join('\n'))
  await writeFile(`${output}/report.json`, JSON.stringify({ baseUrl, passed: true, checks, errors }, null, 2))
  process.stdout.write(`VERIFIED ${checks.length} integration checks. Screenshots: ${output}\n`)
} catch (error) {
  if (page && !page.isClosed()) await page.screenshot({ path: `${output}/failure.png` }).catch(() => {})
  await writeFile(`${output}/report.json`, JSON.stringify({ baseUrl, passed: false, checks, errors, failure: String(error.stack ?? error) }, null, 2))
  process.stderr.write(`${error.stack ?? error}\n`)
  process.exitCode = 1
} finally {
  await browser?.close()
}
