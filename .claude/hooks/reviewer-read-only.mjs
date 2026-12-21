// The reviewer subagent's PreToolUse hook on Bash (.claude/agents/reviewer.md, Decision 28). The
// reviewer reports and changes nothing, and Claude Code can't limit a subagent's Bash to some
// commands through its tool list, so this lets through only commands that read: git's reading
// commands, grep, ls, cat and the like, alone or joined by pipes and lists. It keeps searching open
// (grep, rg, find, git grep, git show), or the reviews would miss things.
//
// It's an allow list, so a command it doesn't know is refused, with the reason, and the reviewer
// can find another way to read. Whatever the command, it refuses what could run another command or
// write a file: $( ), backticks, ( ), a variable set in front of a command, a here-document, and >
// into anything but /dev/null. If the hook itself fails, it refuses too, rather than let the
// command through. Claude Code runs a project subagent's hooks only once the folder is trusted.

import { readFileSync } from 'node:fs'

/** Commands that only read, apart from the options WRITES lists. */
const READERS = new Set([
  'basename',
  'cat',
  'cd',
  'cmp',
  'column',
  'comm',
  'cut',
  'diff',
  'dirname',
  'du',
  'echo',
  'egrep',
  'fgrep',
  'find',
  'grep',
  'head',
  'jq',
  'ls',
  'nl',
  'printf',
  'pwd',
  'realpath',
  'rg',
  'sort',
  'stat',
  'tail',
  'tr',
  'true',
  'uniq',
  'wc',
  'which',
])

const FIND_ACTIONS = new Set(['-exec', '-execdir', '-ok', '-okdir', '-delete', '-fprint', '-fprint0', '-fprintf', '-fls'])

/** For a reading command that can also write a file or run another one: what it would do. */
const WRITES = {
  find: (args) => (args.some((arg) => FIND_ACTIONS.has(arg)) ? 'with -exec, -delete or -fprint runs a command or writes a file' : null),
  sort: (args) => (args.some((arg) => arg.startsWith('--output') || /^-[^-]*o/.test(arg)) ? 'with -o writes a file' : null),
  rg: (args) => (args.some((arg) => arg.startsWith('--pre')) ? 'with --pre runs a command' : null),
  uniq: (args) => (args.filter((arg) => !arg.startsWith('-')).length > 1 ? 'with a second file name writes to it' : null),
}

/** git's commands that only read. */
const GIT_READERS = new Set([
  'blame',
  'cat-file',
  'cherry',
  'count-objects',
  'describe',
  'diff',
  'diff-tree',
  'for-each-ref',
  'grep',
  'log',
  'ls-files',
  'ls-remote',
  'ls-tree',
  'merge-base',
  'name-rev',
  'range-diff',
  'rev-list',
  'rev-parse',
  'shortlog',
  'show',
  'show-branch',
  'show-ref',
  'status',
  'whatchanged',
])

/** git's options before the command that don't change what it does. -C <folder> is handled apart. */
const GIT_GLOBAL_OPTIONS = new Set(['--no-pager', '-P', '--no-optional-locks'])

/** Options with which git branch and git tag only list. Any other option, such as -d, changes them. */
const BRANCH_LISTING = new Set(['-a', '--all', '-r', '--remotes', '-v', '-vv', '--verbose', '--show-current', '-i', '--ignore-case'])
const TAG_LISTING = new Set(['-i', '--ignore-case'])
const LISTING = [
  '-l',
  '--list',
  '--contains',
  '--no-contains',
  '--merged',
  '--no-merged',
  '--points-at',
  '--format',
  '--sort',
  '--color',
  '--no-color',
  '--column',
  '--no-column',
]
/** The listing options after which a name is a pattern or a commit, not a branch or tag to make. */
const TAKES_NAMES = new Set(['-l', '--list', '--contains', '--no-contains', '--merged', '--no-merged', '--points-at'])

/** git's commands that read with some options or actions and write with others. */
const GIT_SOMETIMES = {
  branch: (options) => listsOnly(options, BRANCH_LISTING),
  tag: (options) => listsOnly(options, TAG_LISTING),
  stash: ([action]) => action === 'list' || action === 'show',
  worktree: ([action]) => action === 'list',
  remote: (options) => [undefined, 'show', 'get-url'].includes(options.find((option) => !option.startsWith('-'))),
  reflog: ([action]) => !['expire', 'delete', 'drop'].includes(action),
}

const RUNS_A_COMMAND = 'runs a command inside the command'

/** Why a command was refused. */
class Refusal extends Error {}

function refuse(reason) {
  throw new Refusal(reason)
}

// Splitting the command line into simple commands, each as its words, the way the shell does for
// the parts this hook allows: quotes and backslashes are taken out, and operators end a command.

function append(state, text) {
  state.word = (state.word ?? '') + text
}

function endWord(state) {
  if (state.word !== null) state.words.push(state.word)
  state.word = null
}

function endCommand(state) {
  endWord(state)
  if (state.words.length) state.commands.push(state.words)
  state.words = []
}

function plain(state) {
  append(state, state.line[state.at])
  state.at += 1
}

function space(state) {
  endWord(state)
  state.at += 1
}

function separator(state) {
  endCommand(state)
  state.at += 1
}

function singleQuoted(state) {
  const end = state.line.indexOf("'", state.at + 1)
  if (end < 0) refuse('has a quote that never closes')
  append(state, state.line.slice(state.at + 1, end))
  state.at = end + 1
}

function doubleQuoted(state) {
  let at = state.at + 1
  let text = ''
  while (at < state.line.length && state.line[at] !== '"') {
    if (state.line[at] === '`' || state.line.startsWith('$(', at)) refuse(RUNS_A_COMMAND)
    if (state.line[at] === '\\' && '"\\$`'.includes(state.line[at + 1] ?? 'x')) at += 1
    text += state.line[at]
    at += 1
  }
  if (at >= state.line.length) refuse('has a quote that never closes')
  append(state, text)
  state.at = at + 1
}

function escaped(state) {
  const next = state.line[state.at + 1]
  // A backslash before a line break carries the command on to the next line.
  if (next !== undefined && next !== '\n') append(state, next)
  state.at += 2
}

function dollar(state) {
  if (state.line[state.at + 1] === '(') refuse(RUNS_A_COMMAND)
  plain(state)
}

function comment(state) {
  if (state.word !== null) return plain(state)
  const end = state.line.indexOf('\n', state.at)
  state.at = end < 0 ? state.line.length : end
}

function ampersand(state) {
  if (state.line[state.at + 1] !== '>') return separator(state)
  // &> sends both streams to the same place.
  endWord(state)
  state.at += 1
  redirectOut(state)
}

/** A number written just before > or <, as in 2>, is the stream, not a word of the command. */
function dropStreamNumber(state) {
  if (state.word !== null && /^\d+$/.test(state.word)) state.word = null
  endWord(state)
}

/** The file or stream after > or <, if it's written plainly enough to read. */
function readTarget(state) {
  const match = /^[ \t]*(?:'([^']*)'|"([^"$`\\]*)"|([^\s;&|<>()'"`$\\#]+))/.exec(state.line.slice(state.at))
  if (!match) refuse("sends its output somewhere this hook can't read")
  state.at += match[0].length
  return match[1] ?? match[2] ?? match[3]
}

function redirectOut(state) {
  dropStreamNumber(state)
  state.at += 1
  if (state.line[state.at] === '>' || state.line[state.at] === '|') state.at += 1
  if (state.line[state.at] === '&') {
    state.at += 1
    const stream = readTarget(state)
    if (!/^(?:\d+|-)$/.test(stream)) refuse(`writes to ${stream}`)
    return
  }
  const target = readTarget(state)
  if (target !== '/dev/null') refuse(`writes to ${target}`)
}

function redirectIn(state) {
  dropStreamNumber(state)
  state.at += 1
  const next = state.line[state.at]
  if (next === '(') refuse(RUNS_A_COMMAND)
  if (next === '>') refuse('opens a file for writing')
  if (next === '<') refuse('uses a here-document')
  if (next === '&') state.at += 1
  readTarget(state)
}

const HANDLERS = {
  "'": singleQuoted,
  '"': doubleQuoted,
  '\\': escaped,
  ' ': space,
  '\t': space,
  '\r': space,
  '\n': separator,
  ';': separator,
  '|': separator,
  '&': ampersand,
  '>': redirectOut,
  '<': redirectIn,
  $: dollar,
  '#': comment,
  '`': () => refuse(RUNS_A_COMMAND),
  '(': () => refuse('runs commands in a subshell'),
  ')': () => refuse('runs commands in a subshell'),
}

/** The command line's simple commands, each as its words. */
function commandsIn(line) {
  const state = { line, at: 0, word: null, words: [], commands: [] }
  while (state.at < line.length) (HANDLERS[line[state.at]] ?? plain)(state)
  endCommand(state)
  return state.commands
}

// Checking each simple command.

/** An option of git branch or git tag that only lists, alone or in a bundle such as -av. */
function isListingOption(option, listing) {
  const name = option.split('=')[0]
  if (listing.has(name) || LISTING.includes(name)) return true
  return /^-[a-zA-Z]{2,}$/.test(name) && [...name.slice(1)].every((letter) => listing.has(`-${letter}`))
}

/** git branch or git tag only lists: every option lists, and a name comes only after one that takes
 * a pattern or a commit, such as --list or --contains. */
function listsOnly(options, listing) {
  const takesNames = options.some((option) => TAKES_NAMES.has(option.split('=')[0]))
  return options.every((option) => (option.startsWith('-') ? isListingOption(option, listing) : takesNames))
}

function checkGit(args) {
  const rest = [...args]
  while (rest[0]?.startsWith('-')) {
    const option = rest.shift()
    if (option === '-C') rest.shift()
    else if (!GIT_GLOBAL_OPTIONS.has(option)) refuse(`gives git ${option}, which can change what it does`)
  }
  const [command, ...options] = rest
  if (command === undefined) return
  if (options.some((option) => option === '--output' || option.startsWith('--output='))) refuse(`writes git ${command}'s output to a file`)
  if (command === 'grep' && options.some((option) => option.startsWith('-O') || option.startsWith('--open-files-in-pager'))) {
    refuse('opens the files git grep finds in another program')
  }
  if (GIT_READERS.has(command)) return
  if (!GIT_SOMETIMES[command]?.(options)) refuse(`runs git ${[command, ...options].join(' ')}, which can change the repository`)
}

function checkCommand(words) {
  const [name, ...args] = words
  if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(name)) refuse(`sets ${name.split('=')[0]} for the command, which can make it run another program`)
  if (name === 'git') return checkGit(args)
  if (!READERS.has(name)) refuse(`runs ${name}, which isn't on this hook's list of commands that only read`)
  const writes = WRITES[name]?.(args)
  if (writes) refuse(`runs ${name}, which ${writes}`)
}

function deny(reason) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: `The reviewer only reads, so its hook refused this command: it ${reason}. Use a command that only reads, such as git diff, git log, git show, git grep, grep, ls or cat, or the Read, Grep and Glob tools.`,
      },
    }),
  )
}

try {
  const { tool_input: toolInput = {} } = JSON.parse(readFileSync(0, 'utf8'))
  const commands = commandsIn(toolInput.command ?? '')
  if (!commands.length) refuse('has no command in it')
  commands.forEach(checkCommand)
} catch (error) {
  // A bug in this hook refuses the command rather than letting it through unchecked.
  deny(error instanceof Refusal ? error.message : `couldn't be checked, because the hook failed (${error.message})`)
}
