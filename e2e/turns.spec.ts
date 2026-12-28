// How the tests of several worktrees share this computer (Decision 48): each run in a slot of its own,
// and the speed tests with the computer to themselves. On ports of this run's own, so that trying them
// holds nothing up.

import { spawn } from 'node:child_process'
import { once } from 'node:events'
import net from 'node:net'
import { ROOT } from '../scripts/servers.mjs'
import { takeSlot, takeTurn } from '../scripts/turns.mjs'
import { expect, test } from './support/fixtures'
import { API_PORT, SPARE_PORT, WEB_PORT } from './support/servers'

const TURNS = { gate: SPARE_PORT, places: 2 }
const SLOTS = { first: SPARE_PORT + 3, count: 2, size: 1 }

/** Long enough for a turn that could come to have come. */
const A_WHILE = 500
const aWhile = () => new Promise((resolve) => setTimeout(resolve, A_WHILE))

/** Runs a line of code that takes something, in a process of its own, which then keeps it until it's killed. If the test
 * fails first, it ends with the test's own process, which closes its input. */
async function inAnotherProcess(code: string) {
  const script = `import { takeSlot, takeTurn } from './scripts/turns.mjs'; ${code}; console.log('taken'); process.stdin.resume().on('end', () => process.exit())`
  const child = spawn(process.execPath, ['--input-type=module', '--eval', script], { cwd: ROOT, stdio: ['pipe', 'pipe', 'inherit'] })
  await once(child.stdout, 'data')
  return async () => {
    const gone = once(child, 'exit')
    child.kill('SIGKILL')
    await gone
  }
}

test('shared turns go on beside each other, and one that is alone waits until each gives way or ends', async () => {
  const came: string[] = []
  const take = async (kind: 'shared' | 'alone', name: string) => {
    const turn = await takeTurn(kind, TURNS)
    came.push(name)
    return turn
  }
  const first = await take('shared', 'first')
  const second = await take('shared', 'second')
  await first.giveWay()
  expect(came, 'nothing waits, so giving way changes nothing').toEqual(['first', 'second'])

  const waiting = take('alone', 'alone')
  await aWhile()
  const late = take('shared', 'late')
  const back = first.giveWay().then(() => came.push('first again'))
  await aWhile()
  expect(came, 'the second still has its turn, and nothing new starts').toEqual(['first', 'second'])

  await second.release()
  const alone = await waiting
  await alone.giveWay()
  await aWhile()
  expect(came, 'nothing goes on beside the one that is alone').toEqual(['first', 'second', 'alone'])

  await alone.release()
  await back
  await (await late).release()
  await first.release()
  expect(came.slice(3).sort()).toEqual(['first again', 'late'])
})

test('a turn ends when its process is killed, and waiting for one that never ends says why it stops', async () => {
  const kill = await inAnotherProcess(`await takeTurn('alone', ${JSON.stringify(TURNS)})`)
  await expect(takeTurn('shared', { ...TURNS, timeoutMs: 300 })).rejects.toThrow(`a port from ${SPARE_PORT} to ${SPARE_PORT + 2}`)
  await kill()
  await (await takeTurn('alone', { ...TURNS, timeoutMs: 5000 })).release()
})

test('each run gets a slot no other has, and a killed run gives its slot back', async () => {
  expect(new Set([API_PORT, WEB_PORT, SPARE_PORT]).size, 'the ports of this run differ').toBe(3)
  const kill = await inAnotherProcess(`await takeSlot(${JSON.stringify(SLOTS)})`)
  // Another program has the port the second slot starts with.
  const other = net.createServer().listen(SLOTS.first + 1, '127.0.0.1')
  await once(other, 'listening')
  await expect(takeSlot(SLOTS)).rejects.toThrow('All 2 slots')
  await new Promise((resolve) => other.close(resolve))
  await expect(takeSlot({ ...SLOTS, isUsable: async () => false }), 'none can be used').rejects.toThrow('All 2 slots')
  expect(await takeSlot(SLOTS)).toBe(SLOTS.first + 1)
  await kill()
  expect(await takeSlot(SLOTS)).toBe(SLOTS.first)
})
