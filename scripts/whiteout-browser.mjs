import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import readline from 'node:readline'

await mkdir('wip/whiteout', { recursive: true })
const browser = await chromium.launch({ headless: false, executablePath: '/usr/lib/chromium/chromium', args: ['--enable-features=UseOzonePlatform', '--ozone-platform=wayland'] })
browser.on('disconnected', () => process.stdout.write('BROWSER DISCONNECTED\n'))
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
page.on('pageerror', error => process.stdout.write(`PAGEERROR ${error.message}\n`))
page.on('console', message => { if (message.type() === 'error') process.stdout.write(`CONSOLE ${message.text()}\n`) })
await page.goto(process.env.WHITEOUT_URL || 'http://127.0.0.1:5175/')
process.stdout.write('READY\n')
for await (const line of readline.createInterface({ input: process.stdin })) {
  try {
    const command = JSON.parse(line)
    if (command.action === 'quit') break
    if (command.action === 'goto') await page.goto(command.url)
    if (command.action === 'shot') {
      await page.locator('[role="progressbar"][aria-label="Loading"]').waitFor({ state: 'hidden', timeout: 30000 }).catch(() => {})
      await page.screenshot({ path: `wip/whiteout/${command.name}.png` })
    }
    if (command.action === 'click') await page.locator(command.selector).click()
    if (command.action === 'key') await page.keyboard[command.mode || 'press'](command.key)
    if (command.action === 'resize') await page.setViewportSize({ width: command.width, height: command.height })
    if (command.action === 'eval') process.stdout.write(`${JSON.stringify(await page.evaluate(command.code))}\n`)
    process.stdout.write(`DONE ${command.action}\n`)
  } catch (error) { process.stdout.write(`ERROR ${error.stack}\n`) }
}
await browser.close()
