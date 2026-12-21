// npm run check:citations: code cites docs/spec.md's IDs, such as GEN-6 or Decision 26, and never
// a change's intent or plan (STANDARDS.md 10). Once a change is merged its intent and plan are
// history, which AGENTS.md says not to read, and their numbers start again in every change, so a
// citation of one leads nowhere or to the wrong place.
//
// It reads every file git doesn't ignore, new ones too, apart from Markdown, where the docs and the
// plans themselves live, the folders ESLint also leaves alone because they aren't this project's
// code, and the lockfiles, which tools write and whose hashes could look like "SC12" by chance.

import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { ROOT } from './servers.mjs'

/** What a citation of a change's own documents looks like, and what to call it. */
const CITATIONS = [
  [/\((?:see )?(?:the )?(?:plan|intent)\b/i, 'the plan or intent'],
  [/\b(?:plan|intent)\.md\b/i, "a change's plan or intent"],
  [/\b(?:risk|phase|criterion) \d+\b/i, "a plan's risk or phase, or an intent's criterion"],
  [/\bSC\d+\b/, "an intent's success criterion"],
]

const SKIPPED = ['docs/', 'course/', 'community_contributions/']
const LOCKFILES = new Set(['package-lock.json', 'uv.lock'])
const OWN = path
  .relative(ROOT, import.meta.filename)
  .split(path.sep)
  .join('/')

function projectFiles() {
  return execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--deduplicate'], { cwd: ROOT })
    .toString()
    .split('\0')
    .filter(
      (file) =>
        file &&
        !file.endsWith('.md') &&
        file !== OWN &&
        !LOCKFILES.has(path.posix.basename(file)) &&
        !SKIPPED.some((folder) => file.startsWith(folder)),
    )
}

/** Each line of a file that cites a change's documents, as "file:line: what it cites". */
function citationsIn(file) {
  const full = path.join(ROOT, file)
  // A file deleted from the disk but not yet from git has nothing left to cite.
  if (!existsSync(full)) return []
  const text = readFileSync(full, 'utf8')
  // Pictures and other binary files hold no comments.
  if (text.includes('\0')) return []
  // One entry a line, named by the first pattern it matches, so "(plan, risk 7)" counts once.
  return text.split('\n').flatMap((line, index) => {
    const match = CITATIONS.find(([pattern]) => pattern.test(line))
    return match ? [`${file}:${index + 1}: cites ${match[1]}: ${line.trim()}`] : []
  })
}

const found = projectFiles().flatMap(citationsIn)
if (found.length) {
  console.log(found.join('\n'))
  console.log(
    `\n${found.length} line${found.length === 1 ? ' cites' : 's cite'} a change's intent or plan. Cite docs/spec.md's IDs instead, such as GEN-6 or Decision 26 (STANDARDS.md 10).`,
  )
  process.exitCode = 1
} else {
  console.log("No code cites a change's intent or plan.")
}
