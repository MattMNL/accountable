import { defineConfig } from '@playwright/test'
import { WEB_URL } from './support/servers'

export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.ts',
  // One at a time, on a database the setup seeds (plan, Decision 13).
  workers: 1,
  fullyParallel: false,
  retries: 0,
  // A test left marked .only would skip every other test, so it fails the run instead.
  forbidOnly: true,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  outputDir: '../test-results',
  reporter: [['list'], ['html', { open: 'never', outputFolder: '../playwright-report' }]],
  globalSetup: './support/global-setup.ts',
  globalTeardown: './support/global-teardown.ts',
  use: {
    baseURL: WEB_URL,
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chrome', use: { channel: 'chrome' } }],
})
