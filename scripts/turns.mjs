// Lets the tests of several worktrees run on one computer at the same time (Decision 48). Each run of
// the end-to-end tests gets a slot, with ports and a temporary folder no other run has. And they
// take turns: every step and test shares the computer, except the speed tests, which have it to
// themselves for as long as they last, so that another worktree's work doesn't slow what they time.
//
// A slot or a turn is held by listening on a port, which only one process on the computer can do. It
// needs no file, and it ends when its process does, even one that was killed. Nothing ever connects
// to these ports. The numbers are ones that no known service has, below those that macOS, Linux and
// Windows hand out by themselves.

import net from 'node:net'

/** The ports of the turns: the gate, then one for each step that's sharing the computer. */
const TURNS = { gate: 26500, places: 40 }
/** The ports of the slots: 20 slots of 10 ports. The first port of each says that it's taken. */
const SLOTS = { first: 26600, count: 20, size: 10 }

/** The longest anything waits for its turn. The speed tests take a minute or so, so this is only reached when something
 * hangs, or when another program has one of the ports. */
export const LONGEST_WAIT_MS = 30 * 60 * 1000
/** A wait longer than this is worth a message. */
const SAY_SO_AFTER_MS = 2000

/** Listens on a port of this computer. Null if another process already does, or if the port can't be used. */
function hold(port) {
  return new Promise((resolve) => {
    const server = net.createServer()
    server.once('error', () => resolve(null))
    server.once('listening', () => resolve(server))
    server.listen(port, '127.0.0.1')
    // It doesn't keep a finished process alive.
    server.unref()
  })
}

function letGo(server) {
  return new Promise((resolve) => server.close(resolve))
}

/** Tries `attempt` until it gives something, and says once that it's waiting if that takes a while. */
async function waitFor(attempt, { timeoutMs, message, ports }) {
  const started = Date.now()
  let said = false
  for (;;) {
    const result = await attempt()
    if (result) return result
    const waited = Date.now() - started
    if (waited > timeoutMs) {
      throw new Error(
        `Waited ${Math.round(waited / 60_000)} minutes for the tests in other worktrees. If none are running, another program is using a port from ${ports}.`,
      )
    }
    if (waited > SAY_SO_AFTER_MS && !said) {
      said = true
      console.log(message)
    }
    // Not all at the same moment, so that no one keeps missing out.
    await new Promise((resolve) => setTimeout(resolve, 50 + Math.random() * 100))
  }
}

/**
 * Waits for a turn on this computer, and resolves to it once it has come.
 *
 * - 'shared': beside every other shared turn, and never beside one that's alone.
 * - 'alone': beside no other turn. While it waits for the shared ones to end, no new one starts.
 *
 * A long shared turn calls giveWay() now and then, which ends it, and starts it again, only if something
 * is waiting to be alone. release() ends either kind.
 */
export async function takeTurn(kind, { gate = TURNS.gate, places = TURNS.places, timeoutMs = LONGEST_WAIT_MS } = {}) {
  const waiting = {
    timeoutMs,
    message:
      kind === 'alone'
        ? 'Waiting until the tests in other worktrees pause, to have the computer to itself.'
        : 'Waiting: the speed tests of another worktree have the computer to themselves for now.',
    ports: `${gate} to ${gate + places}`,
  }
  // Whoever has the gate decides who comes in. A shared turn has it only while it takes its place, and one that's alone
  // keeps it to the end.
  const enter = async () => {
    const entrance = await waitFor(() => hold(gate), waiting)
    if (kind === 'shared') {
      try {
        return await waitFor(() => holdFirst(gate + 1, places), waiting)
      } finally {
        await letGo(entrance)
      }
    }
    try {
      for (let place = gate + 1; place <= gate + places; place++) await letGo(await waitFor(() => hold(place), waiting))
      return entrance
    } catch (error) {
      await letGo(entrance)
      throw error
    }
  }

  let held = await enter()
  return {
    async giveWay() {
      if (kind === 'alone') return
      const entrance = await hold(gate)
      if (entrance) return letGo(entrance)
      await letGo(held)
      held = await enter()
    },
    release: () => letGo(held),
  }
}

/** Listens on the first port that's free. */
async function holdFirst(first, count) {
  for (let port = first; port < first + count; port++) {
    const server = await hold(port)
    if (server) return server
  }
  return null
}

/**
 * Takes the first slot that no other run has, until this process ends, and resolves to its first port. The slot's other
 * ports are the run's own. `isUsable` can refuse a slot, such as when another program uses one of them.
 */
export async function takeSlot({ first = SLOTS.first, count = SLOTS.count, size = SLOTS.size, isUsable = async () => true } = {}) {
  for (let port = first; port < first + count * size; port += size) {
    const server = await hold(port)
    if (!server) continue
    if (await isUsable(port)) return port
    await letGo(server)
  }
  throw new Error(`All ${count} slots for the end-to-end tests are taken, on ports ${first} to ${first + count * size - 1}.`)
}
