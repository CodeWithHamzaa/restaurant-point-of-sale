import { existsSync } from 'node:fs'
import { defineConfig, devices } from '@playwright/test'

// Claude's cloud machine has its own Chromium. Everywhere else Playwright's is used.
const cloudBrowser = '/opt/pw-browsers/chromium'
const launchOptions = existsSync(cloudBrowser) ? { executablePath: cloudBrowser } : {}

const laptop = { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 768 } }
const website = { testMatch: /web\/.*\.spec\.ts/ }

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 4,
  forbidOnly: true,
  retries: 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'line',
  use: { baseURL: 'http://localhost:4173', timezoneId: 'Asia/Karachi', screenshot: 'only-on-failure', launchOptions },
  // The desktop app needs no web server, and Windows tests only that.
  webServer: process.env.COUNTER_ONLY === 'desktop' ? undefined : [
    { command: 'npx vite preview', url: 'http://localhost:4173', reuseExistingServer: false },
    { command: 'npx vite --config tests/e2e/harness/vite.config.ts', url: 'http://localhost:4174', reuseExistingServer: false },
  ],
  projects: [
    { name: 'laptop', ...website, use: laptop },
    { name: 'large-laptop', ...website, use: { ...laptop, viewport: { width: 1920, height: 1080 } } },
    { name: 'desktop', testMatch: /desktop\/.*\.spec\.ts/ },
    { name: 'printer', testMatch: /printer\.spec\.ts/, use: { ...laptop, baseURL: 'http://localhost:4174' } },
  ],
})
