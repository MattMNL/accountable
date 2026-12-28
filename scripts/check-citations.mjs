// npm run check:citations: code cites docs/spec.md's IDs, such as GEN-6 or Decision 26, and never
// a change's intent or plan (STANDARDS.md 10). Once a change is merged its intent and plan are
// history, which AGENTS.md says not to read, and their numbers start again in every change, so a
// citation of one leads nowhere or to the wrong place.
//
// Each of the spec's IDs is defined once, too. Two branches that are open at the same time both take
// the next number, git merges their files without a conflict, and a citation then has two meanings.
//
// For citations it reads every file git doesn't ignore, new ones too, apart from Markdown, where the docs and the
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

const SPECS = 'docs/specs/'
/** Where the spec defines an ID: "- **Decision 26. ", "- **Detail 17. ", "- **DEAL-4** " or "- **BR-7, ". */
const DEFINITION = /^\s*- \*\*(Decision \d+|Detail \d+|[A-Z][A-Z\d]*-\d+)\b/

const SKIPPED = ['docs/', 'course/', 'community_contributions/']
const LOCKFILES = new Set(['package-lock.json', 'uv.lock'])
const OWN = path
  .relative(ROOT, import.meta.filename)
  .split(path.sep)
  .join('/')

/** Every file git doesn't ignore that's still on the disk: one can be deleted there and not yet from git. */
function projectFiles() {
  return execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--deduplicate'], { cwd: ROOT })
    .toString()
    .split('\0')
    .filter((file) => file && existsSync(path.join(ROOT, file)))
}

const isCode = (file) =>
  !file.endsWith('.md') && file !== OWN && !LOCKFILES.has(path.posix.basename(file)) && !SKIPPED.some((folder) => file.startsWith(folder))

/** Each line of a file that cites a change's documents, as "file:line: what it cites". */
function citationsIn(file) {
  const text = readFileSync(path.join(ROOT, file), 'utf8')
  // Pictures and other binary files hold no comments.
  if (text.includes('\0')) return []
  // One entry a line, named by the first pattern it matches, so "(plan, risk 7)" counts once.
  return text.split('\n').flatMap((line, index) => {
    const match = CITATIONS.find(([pattern]) => pattern.test(line))
    return match ? [`${file}:${index + 1}: cites ${match[1]}: ${line.trim()}`] : []
  })
}

/** Each ID that the spec's files define more than once, as "ID: file:line and file:line". */
function definedTwice(files) {
  const places = new Map()
  for (const file of files) {
    for (const [index, line] of readFileSync(path.join(ROOT, file), 'utf8').split('\n').entries()) {
      const id = DEFINITION.exec(line)?.[1]
      if (id) places.set(id, [...(places.get(id) ?? []), `${file}:${index + 1}`])
    }
  }
  if (!places.size) throw new Error(`No ID is defined in ${SPECS}, so this check no longer sees how the spec writes them.`)
  return [...places].filter(([, where]) => where.length > 1).map(([id, where]) => `${id}: ${where.join(' and ')}`)
}

const files = projectFiles()
const found = files.filter(isCode).flatMap(citationsIn)
const twice = definedTwice(files.filter((file) => file.startsWith(SPECS) && file.endsWith('.md')))
if (found.length) {
  console.log(found.join('\n'))
  console.log(
    `\n${found.length} line${found.length === 1 ? ' cites' : 's cite'} a change's intent or plan. Cite docs/spec.md's IDs instead, such as GEN-6 or Decision 26 (STANDARDS.md 10).`,
  )
  process.exitCode = 1
}
if (twice.length) {
  console.log(twice.join('\n'))
  console.log(
    `\nThe spec defines ${twice.length === 1 ? 'this ID' : 'these IDs'} more than once. Give the newer one the next free number, in docs/spec.md's index and wherever its own code and docs cite it too.`,
  )
  process.exitCode = 1
}
if (!process.exitCode) console.log("No code cites a change's intent or plan, and each of the spec's IDs is defined once.")
