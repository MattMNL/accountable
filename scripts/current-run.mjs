// Keeps two runs of the checks in one folder apart. Vitest refuses to share its coverage folder, and
// Playwright its results, so two at once make each other fail. Runs in different worktrees can go on
// at the same time, and share the computer through turns.mjs.
//
// A run of npm run check, check:quick or npm test (see steps.mjs) leaves a file in .git while it
// lasts, in the worktree's own part of it. Another run refuses to start, and Claude Code's Stop hook
// (.claude/hooks/check-on-stop.mjs) leaves the checks to the next stop.

import { execFileSync } from 'node:child_process'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { ROOT } from './servers.mjs'

/** A run older than this ended without clearing its file, and another program may have its process
 * number by now. */
const LONGEST_RUN_MS = 60 * 60 * 1000

/** The file a run leaves, or null outside a git repository, where runs aren't kept apart. */
function runFile() {
  try {
    const git = execFileSync('git', ['rev-parse', '--absolute-git-dir'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] })
    return path.join(git.toString().trim(), 'accountable-checks-running')
  } catch {
    return null
  }
}

function isAlive(pid) {
  try {
    process.kill(pid, 0) // Signal 0 stops nothing: it only asks whether the process is there.
    return true
  } catch (error) {
    return error.code === 'EPERM'
  }
}

/** The run under way, as its command and process number, or null. A run that was killed leaves its
 * file behind, so its process is looked for too. */
export function currentRun() {
  const file = runFile()
  if (!file) return null
  try {
    const { command, pid, started } = JSON.parse(readFileSync(file, 'utf8'))
    return Date.now() - started < LONGEST_RUN_MS && isAlive(pid) ? { command, pid } : null
  } catch {
    return null
  }
}

/** Says that this process is running `command`'s steps, until it exits. */
export function startRun(command) {
  const file = runFile()
  if (!file) return
  writeFileSync(file, JSON.stringify({ command, pid: process.pid, started: Date.now() }))
  process.on('exit', () => rmSync(file, { force: true }))
}
