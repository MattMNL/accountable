import { defineConfig } from '@playwright/test'
import { CHROME_ARGS, SIGNED_IN, WEB_URL } from './support/servers'

export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.ts',
  // One at a time, on a database the setup seeds (Decision 13).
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
    launchOptions: { args: CHROME_ARGS },
    // Signed in as the test user, as the global setup saved it. auth.spec.ts starts signed out.
    storageState: SIGNED_IN,
    viewport: { width: 1440, height: 900 },
    // The browser's language, which System follows (detail 28), whatever this computer's is.
    locale: 'en-US',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chrome', use: { channel: 'chrome' } }],
})
