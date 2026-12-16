import { stopTestServers } from './servers'

export default async function globalTeardown() {
  await stopTestServers()
}
