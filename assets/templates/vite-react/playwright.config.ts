import { defineConfig, devices } from '@playwright/test'

// Override with E2E_PORT if this port is taken on your machine.
const PORT = Number(process.env['E2E_PORT'] ?? 4173)
const BASE_URL = `http://127.0.0.1:${PORT}`
const isCI = Boolean(process.env['CI'])

// End-to-end tests run against the production build (`build` first), at three
// viewport sizes. Install the browser once with the `e2e:install` script.
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  reporter: isCI ? 'github' : 'list',
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'mobile',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 375, height: 667 },
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      name: 'tablet',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 768, height: 1024 },
      },
    },
    {
      name: 'desktop',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 800 },
      },
    },
  ],
  webServer: {
    command: `node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: BASE_URL,
    // Always start our own server: reusing whatever listens on PORT could test a
    // different app. If the port is taken, Playwright fails with a clear error.
    reuseExistingServer: false,
  },
})
