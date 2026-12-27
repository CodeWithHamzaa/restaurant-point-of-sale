import { defineConfig, devices } from '@playwright/test'

process.env.TZ = 'Asia/Karachi'

const web = /web\/.*\.spec\.ts/

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: true,
  retries: 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'line',
  use: { baseURL: 'http://localhost:4173', timezoneId: 'Asia/Karachi', screenshot: 'only-on-failure' },
  webServer: { command: 'npx vite preview', url: 'http://localhost:4173', reuseExistingServer: false },
  projects: [
    { name: 'laptop', testMatch: web, use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 768 } } },
    { name: 'phone', testMatch: web, use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
    { name: 'desktop-app', testMatch: /desktop.*\.spec\.ts/ },
  ],
})
