import fs from 'node:fs'
import { SIGNED_IN, stopTestServers } from './servers'

export default async function globalTeardown() {
  await stopTestServers()
  fs.rmSync(SIGNED_IN, { force: true })
}
