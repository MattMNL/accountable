// Claude Code's Stop hook (.claude/settings.json). When the agent finishes a turn, it runs
// npm run check:quick if a file other than Markdown has changed since the checks last passed, or
// only npm run check:gitleaks if just the Markdown or the git history has, since gitleaks is the
// one check that reads them, and otherwise nothing. If the run fails, it blocks the stop and sends
// the failing steps' output back to the agent to fix.
//
// It blocks only once in a row. The stop that follows a block (stop_hook_active) runs the checks
// again but always lets the agent stop, so it can't loop. If they still fail, it tells the user.
//
// While another run of the checks is under way, such as one the agent left in the background, it
// doesn't start check:quick beside it, since the two would make each other fail. Nothing is
// recorded as passed, so the next stop checks.

import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { currentRun } from '../../scripts/current-run.mjs'

/** The most lines of a failing step's output to send back, from its end. */
const MAX_LINES = 150

const input = JSON.parse(readFileSync(0, 'utf8'))
const root = process.env.CLAUDE_PROJECT_DIR ?? input.cwd

const state = treeState()
const passed = state ? lastPass(state.passFile) : {}
if (!state || passed.code !== state.code) {
  const running = currentRun()
  if (running) say(`${running.command} is still running, so this stop's checks didn't start. The next stop runs them.`)
  else check('npm run check:quick')
} else if (passed.docs !== state.docs || passed.history !== state.history) check('npm run check:gitleaks')

/** Tells the user, without holding the agent back. */
function say(message) {
  console.log(JSON.stringify({ systemMessage: message }))
}

function check(command) {
  // 2>&1 keeps each step's errors in order with the rest of its output.
  const run = spawnSync(`${command} 2>&1`, { cwd: root, shell: true, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
  if (run.status === 0) {
    if (state) writeFileSync(state.passFile, JSON.stringify({ code: state.code, docs: state.docs, history: state.history }))
    return
  }

  const output = (run.stdout ?? run.error?.message ?? '')
    .split('\n')
    .filter((line) => !line.startsWith('npm warn'))
    .join('\n')
  const { failed, report } = failures(output)
  if (input.stop_hook_active) {
    say(`${command} still fails${failed.length ? `: ${failed.join(', ')}` : ''}.`)
  } else {
    console.log(JSON.stringify({ decision: 'block', reason: `${command} failed. Fix what it found.\n\n${report}` }))
  }
}

/**
 * Fingerprints of what the checks read, and the file in .git that keeps the last passing ones.
 * - code: the path and contents of every file git doesn't ignore, apart from Markdown. Ignored
 *   files aren't counted, though gitleaks's scan of the disk reads some of them. The date isn't
 *   counted either, so a turn that changes only the docs on a new day doesn't run every test: a
 *   test that starts failing because the date moved shows up at the next change to the code, at
 *   npm run check, or in CI.
 * - docs: the path and contents of every Markdown file, which Prettier skips and no code reads.
 * - history: the commits that HEAD and every branch, remote branch and tag point to, which
 *   gitleaks scans from. Renaming a remote, or pushing commits it already has, leaves it the same.
 * Null outside a git repository, and then the checks always run.
 */
function treeState() {
  try {
    const git = (...args) => execFileSync('git', args, { cwd: root, maxBuffer: 256 * 1024 * 1024 }).toString()
    const top = git('rev-parse', '--show-toplevel').trim()
    const code = createHash('sha256')
    const docs = createHash('sha256')
    for (const file of git('ls-files', '-z', '--cached', '--others', '--exclude-standard', '--deduplicate').split('\0')) {
      if (file) (file.endsWith('.md') ? docs : code).update(`\0${file}\0`).update(readOrMissing(path.join(top, file)))
    }
    const tips = new Set(git('for-each-ref', '--format=%(objectname)').split('\n').filter(Boolean))
    tips.add(git('rev-parse', 'HEAD').trim())
    const history = createHash('sha256').update([...tips].sort().join('\n'))
    const passFile = path.join(git('rev-parse', '--absolute-git-dir').trim(), 'claude-check-quick-passed')
    return { code: code.digest('hex'), docs: docs.digest('hex'), history: history.digest('hex'), passFile }
  } catch {
    return null
  }
}

/** The fingerprints saved by the last pass, or none if there's no pass yet. */
function lastPass(passFile) {
  try {
    return JSON.parse(readFileSync(passFile, 'utf8'))
  } catch {
    return {}
  }
}

/** The file's bytes, or a marker that no file can match if it's missing, as a deleted file is. */
function readOrMissing(file) {
  try {
    return readFileSync(file)
  } catch {
    return '\0missing\0'
  }
}

/**
 * The names of the failed steps, from check.mjs's summary, and a report of each one's output and
 * the summary. With no summary, because the run stopped early or was a single step, the report is
 * the output's end.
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
