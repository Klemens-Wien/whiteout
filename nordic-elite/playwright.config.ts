import { defineConfig, devices } from '@playwright/test'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const local = '/opt/pw-browsers/chromium', PORT = Number(process.env.E2E_PORT ?? 8799)
const gl = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
const phone = { ...devices['iPhone 14'], defaultBrowserType: undefined, deviceScaleFactor: 1 }
/** Runs against the production build behind the real server, on a fresh database. */
export default defineConfig({
  testDir: 'e2e', timeout: 90_000, expect: { timeout: 10_000 }, workers: 3, fullyParallel: true, reporter: [['list']],
  use: { baseURL: `http://localhost:${PORT}`, browserName: 'chromium', launchOptions: { args: gl, ...(existsSync(local) ? { executablePath: local } : {}) }, actionTimeout: 8000 },
  webServer: { command: 'node --experimental-strip-types server/index.ts', url: `http://localhost:${PORT}/api/health`, env: { PORT: String(PORT), DB_FILE: join(tmpdir(), `nordic-e2e-${PORT}-${process.pid}.db`) }, reuseExistingServer: false },
  projects: [
    { name: 'phone-portrait', use: { ...phone, viewport: { width: 390, height: 844 } } },
    { name: 'phone-landscape', use: { ...phone, viewport: { width: 667, height: 375 } } },
    { name: 'desktop', use: { viewport: { width: 1280, height: 720 } } },
  ],
})
