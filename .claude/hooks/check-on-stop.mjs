// Claude Code's Stop hook (.claude/settings.json). When the agent finishes a turn, it runs
// npm run check:quick, unless nothing has changed since the checks last passed. If a step fails,
// it blocks the stop and sends the failing steps' output back to the agent to fix.
//
// It blocks only once in a row. The stop that follows a block (stop_hook_active) runs the checks
// again but always lets the agent stop, so it can't loop. If they still fail, it tells the user.

import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

/** The most lines of a failing step's output to send back, from its end. */
const MAX_LINES = 150

const input = JSON.parse(readFileSync(0, 'utf8'))
const root = process.env.CLAUDE_PROJECT_DIR ?? input.cwd

const state = treeState()
if (!state || readOrEmpty(state.passFile, 'utf8') !== state.fingerprint) check()

function check() {
  // 2>&1 keeps each step's errors in order with the rest of its output.
  const run = spawnSync('npm run check:quick 2>&1', { cwd: root, shell: true, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
  if (run.status === 0) {
    if (state) writeFileSync(state.passFile, state.fingerprint)
    return
  }

  const output = (run.stdout ?? run.error?.message ?? '')
    .split('\n')
    .filter((line) => !line.startsWith('npm warn'))
    .join('\n')
  const { failed, report } = failures(output)
  if (input.stop_hook_active) {
    const message = `npm run check:quick still fails${failed.length ? `: ${failed.join(', ')}` : ''}.`
    console.log(JSON.stringify({ systemMessage: message }))
  } else {
    console.log(JSON.stringify({ decision: 'block', reason: `npm run check:quick failed. Fix what it found.\n\n${report}` }))
  }
}

/**
 * A fingerprint of what the checks read, and the file in .git that keeps the last passing one.
 * It covers every branch and commit, since gitleaks scans them all; the files git doesn't ignore,
 * as their changes from the last commit and those files' contents; and today's date, so the
 * checks run at least once a day for the tests that depend on it. Ignored files aren't counted,
 * though gitleaks's scan of the disk reads some of them. Null outside a git repository, and then
 * the checks always run.
 */
function treeState() {
  try {
    const git = (...args) => execFileSync('git', args, { cwd: root, maxBuffer: 256 * 1024 * 1024 })
    const top = git('rev-parse', '--show-toplevel').toString().trim()
    const status = git('status', '--porcelain=v1', '-z', '--untracked-files=all')
    const hash = createHash('sha256').update(new Date().toDateString()).update(git('show-ref', '--head')).update(status)
    for (const file of changedFiles(status.toString())) {
      hash.update(`\0${file}\0`).update(readOrEmpty(path.join(top, file), null))
    }
    const gitDir = git('rev-parse', '--absolute-git-dir').toString().trim()
    return { fingerprint: hash.digest('hex'), passFile: path.join(gitDir, 'claude-check-quick-passed') }
  } catch {
    return null
  }
}

/** The paths in `git status --porcelain -z` output, each of which starts after its two status letters. */
function changedFiles(status) {
  const entries = status.split('\0')
  const files = []
  for (let i = 0; i < entries.length; i++) {
    if (!entries[i]) continue
    files.push(entries[i].slice(3))
    // A rename or copy is followed by the path it came from, which has no status letters.
    if (/[RC]/.test(entries[i].slice(0, 2))) i++
  }
  return files
}

/** The file's contents, as text or with a null encoding as bytes, or '' if it's missing or can't be read. */
function readOrEmpty(file, encoding) {
  try {
    return readFileSync(file, encoding)
  } catch {
    return ''
  }
}

/**
 * The names of the failed steps, from check.mjs's summary, and a report of each one's output and
 * the summary. If there's no summary, because the run stopped early, the report is the output's end.
 */
function failures(output) {
  const sections = output.split(/^=== /m).slice(1)
  const summary = sections.find((section) => section.startsWith('Summary'))
  if (!summary) return { failed: [], report: tail(output) }

  const failed = [...summary.matchAll(/^\s+FAILED\s+(.+?)\s{2,}/gm)].map((match) => match[1])
  const failedSections = sections.filter((section) => failed.some((name) => section.startsWith(`${name}: npm run `)))
  const report = [...failedSections.map((section) => `=== ${tail(section.trim())}`), `=== ${summary.trim()}`].join('\n\n')
  return { failed, report }
}

/** The text's first line, which names the step, and its last MAX_LINES lines. */
function tail(text) {
  const [first, ...rest] = text.split('\n')
  if (rest.length <= MAX_LINES) return text
  return [first, `[${rest.length - MAX_LINES} lines left out]`, ...rest.slice(-MAX_LINES)].join('\n')
}
