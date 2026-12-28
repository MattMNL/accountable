import { chromium } from '@playwright/test'
import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import { takeTurn } from '../../scripts/turns.mjs'
import { CHROME_ARGS, DB_PATH, KEY_SEED_SETTING, SIGNED_IN, TEST_USER, WEB_URL, checkSafePath, seed, startTestServers } from './servers'

/** Signs the test user in through the sign-in screen, once, and saves the session for the
 * tests to start with (AUTH-6). */
async function signIn() {
  const browser = await chromium.launch({ channel: 'chrome', args: CHROME_ARGS })
  try {
    const page = await browser.newPage({ baseURL: WEB_URL })
    await page.goto('/')
    await page.getByLabel(/^Email/).fill(TEST_USER.email)
    await page.getByLabel(/^Password/).fill(TEST_USER.password)
    await page.getByRole('button', { name: 'Sign in' }).click()
    await page.getByRole('navigation', { name: 'Main' }).waitFor()
    await page.context().storageState({ path: SIGNED_IN })
  } finally {
    await browser.close()
  }
}

export default async function globalSetup() {
  checkSafePath()
  // A new key for each run, never saved. The workers get it through the environment.
  process.env[KEY_SEED_SETTING] = randomBytes(32).toString('hex')
  for (const suffix of ['', '-wal', '-shm']) fs.rmSync(DB_PATH + suffix, { force: true })
  fs.rmSync(SIGNED_IN, { force: true })
  const turn = await takeTurn('shared')
  seed('normal')
  await startTestServers()
  await signIn()
  await turn.release()
}
