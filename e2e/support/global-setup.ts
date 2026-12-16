import fs from 'node:fs'
import { DB_PATH, checkSafePath, seed, startTestServers } from './servers'

export default async function globalSetup() {
  checkSafePath()
  for (const suffix of ['', '-wal', '-shm']) fs.rmSync(DB_PATH + suffix, { force: true })
  seed('normal')
  await startTestServers()
}
