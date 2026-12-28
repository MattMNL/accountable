// `npm run ios -- <command>`: Accountable in Safari on a simulated iPhone and iPad, for the
// ios-check subagent and for people (Decision 46). It needs a Mac with Xcode, for Apple's simctl,
// and Facebook's idb. Only Node's built-in modules are used.
//
// `start` runs a copy of the app of its own: local mode, sample data in a temporary folder, and
// ports nothing else here uses. Each later command finds that copy and the two simulators by
// itself. `open` opens only the copy's own pages, and `type` types only into a page, never into
// Safari's address.

import { execFile } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { LOCAL_MODE_ENV, ROOT, isPortFree, startServers, stopPid, waitForUrl } from './servers.mjs'

const API_PORT = 8123
const WEB_PORT = 5193
const ADDRESS = `http://localhost:${WEB_PORT}`
const SCREENSHOTS = path.join(ROOT, '.playwright-mcp', 'ios-check')
/** Where the copy's data, its logs and what `stop` needs to know are. */
const FOLDER = path.join(os.tmpdir(), 'accountable-ios')
const STATE = path.join(FOLDER, 'state.json')

const SAFARI = 'com.apple.mobilesafari'
const TYPE = 'com.apple.CoreSimulator.SimDeviceType'
const DEVICES = {
  iphone: { name: 'Accountable iPhone', type: `${TYPE}.iPhone-17` },
  ipad: { name: 'Accountable iPad', type: `${TYPE}.iPad-Air-11-inch-M4` },
}

const USAGE = `npm run ios -- <command>, with <device> iphone or ipad:

  start                           start a copy of the app with sample data, and both simulators
  stop                            stop them, and delete the copy's data
  open <device> <page>            open a page, such as /pipeline, in a new tab. Put one with a ? in quotes
  read <device> [all]             list what's on the screen, or with "all" on the whole page
  look <device> <name>            save a screenshot in .playwright-mcp/ios-check/
  tap <device> <what>             tap something by its name, or at a position such as 200,340
  type <device> <text>            type into the page's field that has the focus
  scroll <device> <what>          scroll until something can be seen, without tapping it
  swipe <device> up|down|left|right [position to start from]
  drag <device> <what> <to>       hold something, move it and let go. Both have to be on the screen
  close <device>                  close the keyboard, or a date picker or menu of Safari's
  turn <device> upright|sideways
  mode <device> light|dark
  text <device> 100|200           set Safari's text size, in per cent`

const INSTALL = `It runs on a Mac with Xcode and idb:
  1. Install Xcode from the App Store, open it once and add the iOS platform.
  2. sudo xcode-select -s /Applications/Xcode.app/Contents/Developer
  3. brew tap facebook/fb && brew trust --formula facebook/fb/idb-companion && brew install idb-companion
  4. uv tool install --python 3.12 fb-idb`

class Problem extends Error {}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** Runs a command and returns what it says. `nothingToDo` is the exit code with which it says that there
 * was nothing to stop or to show, which isn't a problem. */
async function run(command, args, { timeout = 60_000, nothingToDo } = {}) {
  try {
    // ps writes a time in the language of the person's own settings, and these have to compare.
    const env = { ...process.env, LC_ALL: 'C' }
    return (await promisify(execFile)(command, args, { timeout, env, maxBuffer: 64 * 1024 * 1024 })).stdout
  } catch (error) {
    if (nothingToDo !== undefined && error.code === nothingToDo) return ''
    if (error.code === 'ENOENT') throw new Problem(`${command} isn't installed.\n\n${INSTALL}`)
    const said = (error.stderr || error.stdout || error.message).trim().split('\n').slice(-3).join('\n')
    throw new Problem(`${command} ${args.slice(0, 2).join(' ')} failed: ${said}`)
  }
}

const simctl = (...args) => run('xcrun', ['simctl', ...args], { timeout: 180_000 })
const idb = (udid, ...args) => run('idb', ['ui', args[0], '--udid', udid, ...args.slice(1)])

// The simulators

async function simulators() {
  const { devices } = JSON.parse(await simctl('list', '-j', 'devices'))
  return Object.values(devices)
    .flat()
    .filter((device) => device.isAvailable)
}

/** The device's simulator, or undefined when it hasn't been made yet. */
const findSimulator = async (device) => (await simulators()).find(({ name }) => name === DEVICES[device].name)

async function booted(device) {
  const found = await findSimulator(device)
  if (found?.state !== 'Booted') throw new Problem(`${DEVICES[device].name} isn't running. Run npm run ios -- start first.`)
  return found.udid
}

/** Ends the helper idb keeps running for a simulator, and takes it off idb's own list, or idb goes on
 * trying to reach it. */
async function letGo(udid) {
  await run('pkill', ['-f', `idb_companion --udid ${udid}`], { nothingToDo: 1 })
  await run('idb', ['disconnect', udid])
}

async function boot(device) {
  const { name, type } = DEVICES[device]
  const udid = (await findSimulator(device))?.udid ?? (await simctl('create', name, type)).trim()
  // One left by a run that was cut off would no longer answer.
  await letGo(udid)
  // -b boots it if it isn't running, and waits until it's ready.
  await simctl('bootstatus', udid, '-b')
  // iOS shows its tip about sliding over the keys once, on top of the keyboard.
  await simctl('spawn', udid, 'defaults', 'write', 'com.apple.Preferences', 'DidShowContinuousPathIntroduction', '-bool', 'true')
  return udid
}

/** Closes Safari and takes away the tabs, the text size and what the app kept in the browser of the run
 * before, such as its language, or it would open and use them again. */
async function resetSafari(udid) {
  await run('xcrun', ['simctl', 'terminate', udid, SAFARI], { nothingToDo: 3 })
  const { dataPath } = (await simulators()).find((device) => device.udid === udid)
  const container = (await simctl('get_app_container', udid, SAFARI, 'data')).trim()
  for (const folder of [
    path.join(dataPath, 'Library', 'Safari'),
    path.join(container, 'Library', 'WebKit', SAFARI, 'WebsiteData', 'Default'),
  ])
    fs.rmSync(folder, { recursive: true, force: true })
  for (const end of ['', '-shm', '-wal'])
    fs.rmSync(path.join(container, 'Library', 'Safari', `PerSitePreferences.db${end}`), { force: true })
}

// The copy of the app

function readState() {
  try {
    return JSON.parse(fs.readFileSync(STATE, 'utf8'))
  } catch {
    return null
  }
}

/** Stops unless the copy answers and runs in local mode, so nothing here can open the team's data. */
async function checkLocalMode() {
  let mode
  try {
    const response = await fetch(`${ADDRESS}/api/config`, { signal: AbortSignal.timeout(5000) })
    mode = (await response.json()).mode
  } catch {
    throw new Problem("The copy of the app isn't running. Run npm run ios -- start first.")
  }
  if (mode !== 'local') throw new Problem(`The app at ${ADDRESS} isn't in local mode, so it may hold real data. Nothing was opened.`)
}

/** When a process started, or '' when it isn't running. With its ID this tells whether it's still the
 * same process: after a restart of the computer the ID may belong to something else. */
const startedAt = async (pid) => (await run('ps', ['-o', 'lstart=', '-p', String(pid)], { nothingToDo: 1 })).trim()

/** The copy's servers that still run. Refuses when a run in another folder of the project started them. */
async function ownServers() {
  const { root, servers = [] } = readState() ?? {}
  const running = []
  for (const { pid, started } of servers) if ((await startedAt(pid)) === started) running.push(pid)
  if (running.length && root !== ROOT && fs.existsSync(root))
    throw new Problem(`A copy of the app from ${root} is running. Run npm run ios -- stop in that folder first.`)
  return running
}

async function stopApp() {
  await Promise.all((await ownServers()).map((pid) => stopPid(pid)))
  for (const folder of [FOLDER, path.join(os.tmpdir(), `accountable-vite-${WEB_PORT}`)]) {
    fs.rmSync(folder, { recursive: true, force: true })
  }
}

async function startApp() {
  for (const port of [API_PORT, WEB_PORT]) {
    if (!(await isPortFree(port))) throw new Problem(`Port ${port} is in use, by something npm run ios didn't start.`)
  }
  fs.mkdirSync(FOLDER, { recursive: true })
  const log = fs.openSync(path.join(FOLDER, 'servers.log'), 'a')
  const { backend, frontend } = startServers({
    apiPort: API_PORT,
    webPort: WEB_PORT,
    dbPath: path.join(FOLDER, 'accountable.db'),
    // With ACCOUNTABLE_TESTING on, the backend refuses a database outside a temporary folder.
    env: { ...LOCAL_MODE_ENV, ACCOUNTABLE_TESTING: '1' },
    stdio: ['ignore', log, log],
  })
  const servers = []
  for (const { pid } of [backend, frontend]) servers.push({ pid, started: await startedAt(pid) })
  fs.writeFileSync(STATE, JSON.stringify({ root: ROOT, servers }))
  // They go on running after this command has ended, until `stop`.
  backend.unref()
  frontend.unref()
  if (!(await waitForUrl(`${ADDRESS}/api/config`))) {
    const said = fs.readFileSync(path.join(FOLDER, 'servers.log'), 'utf8').trim().split('\n').slice(-5).join('\n')
    throw new Problem(`The copy of the app didn't start:\n${said}`)
  }
}

/** Opens the app on a device, and waits until Safari shows it: the first time takes a while. */
async function openFirstPage(device) {
  const udid = await boot(device)
  await resetSafari(udid)
  await simctl('ui', udid, 'appearance', 'light')
  await idb(udid, 'rotate', 'PORTRAIT')
  await simctl('openurl', udid, ADDRESS)
  const deadline = Date.now() + 60_000
  let reason = 'the page stayed empty'
  while (Date.now() < deadline) {
    await wait(1000)
    try {
      const { found } = await readScreen(udid)
      if (found.some(({ from }) => from === 'page')) return
    } catch (error) {
      if (!(error instanceof Problem)) throw error
      reason = error.message
    }
  }
  throw new Problem(`Safari didn't show the app on ${DEVICES[device].name}: ${reason}`)
}

async function start() {
  if (process.platform !== 'darwin') throw new Problem(`There's no iPhone simulator on this computer.\n\n${INSTALL}`)
  let xcode
  try {
    xcode = (await run('xcodebuild', ['-version'])).split('\n')[0]
  } catch {
    throw new Problem(`Xcode isn't installed or chosen.\n\n${INSTALL}`)
  }
  await run('idb', ['--help'])
  const companion = JSON.parse((await run('idb_companion', ['--version'])).trim().split('\n').at(-1))
  // One left by an earlier run has that run's data, and perhaps older code.
  await stopApp()
  try {
    await startApp()
    await checkLocalMode()
    // Both to the end, even when one fails, so that `stop` finds everything there is to stop.
    const opened = await Promise.allSettled(Object.keys(DEVICES).map(openFirstPage))
    const failed = opened.find(({ status }) => status === 'rejected')
    if (failed) throw failed.reason
  } catch (error) {
    try {
      await stop()
    } catch (second) {
      console.error(`Not everything was stopped: ${second.message}`)
    }
    throw error
  }
  console.log(`Running: ${ADDRESS}, in local mode with sample data, in Safari on both simulators.`)
  console.log(`${xcode}, idb_companion of ${companion.build_date}.`)
}

async function stop() {
  await stopApp()
  for (const { name, state: status, udid } of await simulators()) {
    const isOurs = Object.values(DEVICES).some((device) => device.name === name)
    if (!isOurs) continue
    if (status !== 'Shutdown') await simctl('shutdown', udid)
    await letGo(udid)
  }
}

// What's on the screen

const ROLES = {
  Button: 'button',
  Link: 'link',
  Header: 'heading',
  RadioButton: 'radio',
  TextEntry: 'field',
  PopupButton: 'pop-up button',
  Image: 'image',
  Toggle: 'switch',
}
const STATES = { Selected: 'selected', NotEnabled: 'disabled', IsEditing: 'has the focus' }

const oneLine = (words) =>
  String(words ?? '')
    .replace(/\s+/g, ' ')
    .trim()

function describe(node, from) {
  const traits = node.traits ?? []
  const role = Object.keys(ROLES).find((trait) => traits.includes(trait))
  const { x = 0, y = 0, width = 0, height = 0 } = node.frame ?? {}
  return {
    from,
    name: oneLine(node.AXLabel),
    value: oneLine(node.AXValue),
    role: ROLES[role] ?? (from === 'Safari' ? String(node.type).toLowerCase() : 'text'),
    states: Object.keys(STATES)
      .filter((trait) => traits.includes(trait))
      .map((trait) => STATES[trait]),
    x: Math.round(x + width / 2),
    y: Math.round(y + height / 2),
    width: Math.round(width),
    height: Math.round(height),
  }
}

/** Calls visit with each node and the names of what it's inside, the nearest first. */
function walk(nodes, visit, inside = []) {
  for (const node of [nodes].flat()) {
    visit(node, inside)
    walk(node.children ?? [], visit, node.AXLabel ? [node.AXLabel, ...inside] : inside)
  }
}

/** Where the keyboard starts, with the bars Safari puts on top of the keys, and what closes it: a key on
 * the iPad, and on the iPhone the tick at the end of the bar, which has no name. */
function describeKeyboard(found, keys, hideKey) {
  const bars = found.filter(({ from, y, height }) => from === 'Safari' && y - height / 2 >= keys - 120)
  const toolbar = bars.find(({ name }) => name === 'Toolbar')
  return {
    top: Math.round(Math.min(keys, ...bars.map(({ y, height }) => y - height / 2))),
    close: hideKey ?? (toolbar && { x: toolbar.x + toolbar.width / 2 - 41, y: toolbar.y }),
  }
}

/** Safari says that a tab the bar has scrolled off to the left is at its edge, where another tab is by then, and a
 * tap would open that one. The next tab lying over its middle gives it away. */
function putHiddenTabsOutside(found) {
  const tabs = found.filter(({ role, inside }) => role === 'link' && inside?.some((name) => name.endsWith(', navigation')))
  tabs.forEach((tab, index) => {
    const next = tabs[index + 1]
    if (next?.y === tab.y && next.x - next.width / 2 <= tab.x) tab.x = -Math.round(tab.width / 2)
  })
}

/** Everything with a name: Safari's own buttons, and what a screen reader finds on the page. Also
 * the size of the screen and, when it's open, where the keyboard starts and what closes it. */
async function readScreen(udid) {
  const found = []
  let screen = { width: 0, height: 0 }
  let keys = null
  let hideKey = null
  // axbridge is the only one of idb's ways to read that sees inside a web page.
  const page = JSON.parse(await idb(udid, 'describe-all', '--json', '--nested', '--api', 'axbridge'))
  walk(page, (node, inside) => {
    if (node.frame?.width > screen.width && node.type === 'Application') screen = node.frame
    if (node.traits?.includes('WebContent') && (node.AXLabel || node.AXValue)) {
      const item = { ...describe(node, 'page'), inside }
      const [above = ''] = inside
      const outer = found.findLast(({ name }) => name === above)
      // The words inside something that has them in its own name, such as a button, say nothing new.
      if (item.role === 'text' && above.includes(item.name)) return
      // A link that is the whole of a heading is one line, at the place of the link.
      if (outer?.name === item.name)
        Object.assign(outer, { ...item, role: outer.role.includes(item.role) ? outer.role : `${outer.role}, ${item.role}` })
      else found.push(item)
    }
  })
  putHiddenTabsOutside(found)
  walk(JSON.parse(await idb(udid, 'describe-all', '--json', '--nested')), (node) => {
    if (node.traits?.includes('KeyboardKey')) {
      keys = Math.min(keys ?? Infinity, node.frame.y)
      if (node.AXLabel === 'Hide keyboard') hideKey = describe(node, 'Safari')
    } else if (node.type !== 'Application' && node.AXLabel) found.push(describe(node, 'Safari'))
  })
  return { found, screen, keyboard: keys === null ? null : describeKeyboard(found, keys, hideKey) }
}

const onScreen = ({ x, y }, screen) => x >= 0 && y >= 0 && x <= screen.width && y <= screen.height

function line({ from, name, value, role, states, x, y, width, height }) {
  const said = [`${from === 'Safari' ? 'Safari: ' : ''}${role} "${name}"`]
  if (value) said.push(`= "${value}"`)
  if (states.length) said.push(`(${states.join(', ')})`)
  return `${said.join(' ')}  at ${x},${y}, ${width} x ${height}`
}

/** The position in "200,340", or null when it's a name. */
function position(what) {
  const match = /^(\d+),(\d+)$/.exec(what)
  return match && { x: Number(match[1]), y: Number(match[2]) }
}

async function findByName(udid, what) {
  const reading = await readScreen(udid)
  const { found, screen } = reading
  // What can be pressed comes before a heading or words with the same name.
  const controls = found.filter(({ role }) => /button|link|radio|field|switch/.test(role))
  for (const all of [
    controls.filter(({ name }) => name === what),
    found.filter(({ name }) => name === what),
    controls.filter(({ name }) => name.includes(what)),
    found.filter(({ name }) => name.includes(what)),
  ]) {
    // Of several with the name, the one on the screen is meant, and the page's before Safari's own.
    const matches = [(item) => onScreen(item, screen), ({ from }) => from === 'page'].reduce((left, isMeant) => {
      const meant = left.filter(isMeant)
      return meant.length ? meant : left
    }, all)
    if (matches.length === 1) return { target: matches[0], reading }
    if (matches.length) throw new Problem(`"${what}" could be any of these. Give a position instead:\n${matches.map(line).join('\n')}`)
  }
  throw new Problem(`Nothing here is called "${what}". npm run ios -- read shows the names.`)
}

/** The part of the page's height that nothing lies over: between Safari's bars, the tab bar and the
 * keyboard. */
function clearHeight({ found, screen, keyboard }) {
  // Upright, the clock and the camera lie over the top of the page.
  const clear = { top: screen.height > screen.width ? 60 : 0, bottom: keyboard?.top ?? screen.height }
  for (const { from, name, y, width, height } of found) {
    const isTabBar = name.endsWith(', navigation') && width > height
    if (from !== 'Safari' && !isTabBar) continue
    if (y > screen.height * 0.75) clear.bottom = Math.min(clear.bottom, y - height / 2)
    if (y < screen.height * 0.2) clear.top = Math.max(clear.top, y + height / 2)
  }
  return clear
}

/** Whether a finger can reach the middle of it, with some room: a bar also takes a tap just beside it. */
function isReachable(target, reading) {
  if (!onScreen(target, reading.screen)) return false
  const isFixed = target.from === 'Safari' || target.inside.some((name) => name.endsWith(', navigation'))
  const { top, bottom } = clearHeight(reading)
  const room = 12
  return isFixed || (target.y >= top + room && target.y <= bottom - room)
}

/** Finds it again until it's in the same place twice, since a tap while the page still scrolls only
 * stops the scrolling. While the page changes, a name can be missing for a moment. */
async function findStill(udid, what) {
  let last = null
  let misses = 0
  for (let tries = 0; tries < 12; tries += 1) {
    try {
      const next = await findByName(udid, what)
      if (last && next.target.x === last.target.x && next.target.y === last.target.y) return next
      last = next
    } catch (error) {
      misses += 1
      if (!(error instanceof Problem) || misses === 3) throw error
    }
    await wait(300)
  }
  throw new Problem(`"${what}" keeps moving, so a tap could land on something else.`)
}

/** The swipe that brings it towards the middle: up or down, or sideways when only that is left, as for a tab
 * in a phone's tab bar with large text. `share` is how much of the way to swipe: the page glides on after it. */
function swipeTowards(target, reading, share) {
  const { screen } = reading
  const isBeside = target.x < 0 || target.x > screen.width
  if (isBeside && isReachable({ ...target, x: screen.width / 2 }, reading)) {
    const most = screen.width * 0.6
    const distance = Math.max(-most, Math.min(most, (target.x - screen.width / 2) * share))
    return [
      { x: (screen.width + distance) / 2, y: target.y },
      { x: (screen.width - distance) / 2, y: target.y },
    ]
  }
  const { top, bottom } = clearHeight(reading)
  const middle = (top + bottom) / 2
  const most = (bottom - top) * 0.7
  const distance = Math.max(-most, Math.min(most, (target.y - middle) * share))
  const x = Math.max(20, Math.min(screen.width - 20, target.x))
  return [
    { x, y: middle + distance / 2 },
    { x, y: middle - distance / 2 },
  ]
}

/** Where to touch: a position as it is, or the middle of what has that name, scrolled into view. */
async function place(udid, what, isInPlace = isReachable) {
  const given = position(what)
  if (given) return given
  let { target, reading } = await findStill(udid, what)
  let unmoved = 0
  let share = 1
  for (let tries = 0; tries < 15 && !isInPlace(target, reading); tries += 1) {
    const before = target
    const [from, to] = swipeTowards(target, reading, share)
    await swipeBetween(udid, from, to)
    ;({ target, reading } = await findStill(udid, what))
    // Glided past it, and the same way back would do that again. Something tall, such as a card with large text,
    // could go on like that.
    const [next, end] = swipeTowards(target, reading, share)
    if ((next.y - end.y) * (from.y - to.y) < 0 || (next.x - end.x) * (from.x - to.x) < 0) share /= 2
    unmoved = target.x === before.x && target.y === before.y ? unmoved + 1 : 0
    // Once can be a swipe that only stopped the page, which still glided on from the one before. Twice, and it goes no further.
    if (unmoved === 2) break
  }
  if (!isReachable(target, reading))
    throw new Problem(
      `"${what}" is off the screen or covered, and scrolling didn't reach it.${reading.keyboard ? ' The keyboard is open: close it first.' : ''}\n${line(target)}`,
    )
  return target
}

const points = (...places) => places.flatMap(({ x, y }) => [String(Math.round(x)), String(Math.round(y))])

const swipeBetween = (udid, from, to) => idb(udid, 'swipe', ...points(from, to), '--duration', '0.4')

// The commands

async function open(device, page) {
  if (!/^\/(?!\/)[\w\-/?=&#%.]*$/.test(page ?? '')) throw new Problem('Give a page of the app, such as /pipeline, and not an address.')
  await checkLocalMode()
  await simctl('openurl', await booted(device), ADDRESS + page)
  await wait(3000)
}

async function read(device, all) {
  if (![undefined, 'all'].includes(all)) throw new Problem('Add "all" for the whole page, or nothing.')
  const { found, screen, keyboard } = await readScreen(await booted(device))
  const shown = all === 'all' ? found : found.filter((item) => onScreen(item, screen))
  console.log(`The screen is ${screen.width} x ${screen.height}.${keyboard ? ` The keyboard is open, from ${keyboard.top} down.` : ''}`)
  for (const item of shown) console.log(line(item))
  if (shown.length < found.length) console.log(`${found.length - shown.length} more off the screen: add "all" to list them.`)
}

async function look(device, name) {
  if (!/^[a-z0-9-]+$/.test(name ?? '')) throw new Problem('Give the screenshot a name of small letters, digits and hyphens.')
  const udid = await booted(device)
  fs.mkdirSync(SCREENSHOTS, { recursive: true })
  const file = path.join(SCREENSHOTS, `${device}-${name}.png`)
  await simctl('io', udid, 'screenshot', file)
  await run('sips', ['-Z', '1500', file])
  const { screen } = await readScreen(udid)
  const [width, height] = (await run('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', file])).match(/(?<=: )\d+/g).map(Number)
  const scale = (screen.width / width).toFixed(2)
  console.log(`${path.relative(ROOT, file)} (${width} wide, ${height} high: a place in it, times ${scale}, is a position to tap)`)
}

async function tap(device, what = '') {
  const udid = await booted(device)
  await idb(udid, 'tap', ...points(await place(udid, what)))
  await wait(800)
}

async function type(device, text = '') {
  if (!/^[\x20-\x7e]+$/.test(text)) throw new Problem('Give the text to type, in plain letters, digits and signs.')
  const udid = await booted(device)
  const { found } = await readScreen(udid)
  if (!found.some(({ from, states }) => from === 'page' && states.includes(STATES.IsEditing)))
    throw new Problem('No field on the page has the focus. Tap one first.')
  // After --, idb takes text that starts with a dash as text.
  await idb(udid, 'text', '--', text)
  await wait(500)
}

async function scroll(device, what = '') {
  const isWellInView = (target, reading) => isReachable(target, reading) && target.y < reading.screen.height * 0.55
  await place(await booted(device), what, isWellInView)
}

const WAYS = { up: { x: 0, y: -0.4 }, down: { x: 0, y: 0.4 }, left: { x: -0.6, y: 0 }, right: { x: 0.6, y: 0 } }

async function swipe(device, direction, at) {
  const udid = await booted(device)
  if (!Object.hasOwn(WAYS, direction ?? '')) throw new Problem('Swipe up, down, left or right.')
  const { width, height } = (await readScreen(udid)).screen
  const way = { x: WAYS[direction].x * width, y: WAYS[direction].y * height }
  const from = position(at ?? '') ?? { x: (width - way.x) / 2, y: height * 0.45 - way.y / 2 }
  // Not off the edge, where iOS has gestures of its own.
  const within = (value, size) => Math.max(20, Math.min(size - 20, value))
  await swipeBetween(udid, from, { x: within(from.x + way.x, width), y: within(from.y + way.y, height) })
  await wait(800)
}

async function drag(device, what = '', to = '') {
  const udid = await booted(device)
  const from = await place(udid, what)
  // Scrolling to the second would move the first.
  let until = position(to)
  if (!until) {
    const { target, reading } = await findStill(udid, to)
    if (!isReachable(target, reading))
      throw new Problem(`"${to}" isn't on the screen together with "${what}". Scroll until both are.\n${line(target)}`)
    until = target
  }
  // Held for longer than the app's own 250 ms (Decision 40), then moved slowly enough to follow.
  await idb(udid, 'drag-and-drop', '--press-duration', '0.6', '--duration', '1.2', '--release-duration', '0.4', ...points(from, until))
  await wait(1000)
}

async function turn(device, way) {
  if (!['upright', 'sideways'].includes(way)) throw new Problem('Turn it upright or sideways.')
  await idb(await booted(device), 'rotate', way === 'upright' ? 'PORTRAIT' : 'LANDSCAPE_LEFT')
  await wait(1500)
}

async function mode(device, choice) {
  if (!['light', 'dark'].includes(choice)) throw new Problem('Choose light or dark.')
  await simctl('ui', await booted(device), 'appearance', choice)
  await wait(800)
}

/** Closes the keyboard, or a date picker or a menu of Safari's, and the one it opened from. */
async function close(device) {
  const udid = await booted(device)
  for (let tries = 0; tries < 4; tries += 1) {
    const { found, screen, keyboard } = await readScreen(udid)
    const isOver = found.some(({ from, name }) => from === 'Safari' && /^dismiss (pop-up|context menu)$/i.test(name))
    if (!isOver && !keyboard) return
    if (!isOver && !keyboard.close) throw new Problem('The keyboard has nothing to close it with. Tap beside the field.')
    // A picker and a menu close with a tap beside them.
    await idb(udid, 'tap', ...points(isOver ? { x: screen.width - 10, y: screen.height * 0.6 } : keyboard.close))
    await wait(1000)
  }
  throw new Problem("It didn't close.")
}

/** Sets the text size with Safari's own menu, which doesn't say which size it's at. */
async function text(device, size) {
  if (!['100', '200'].includes(size)) throw new Problem('Choose 100 or 200.')
  const udid = await booted(device)
  const press = async (what, times) => {
    const target = await place(udid, what)
    for (let time = 0; time < times; time += 1) await idb(udid, 'tap', ...points(target))
  }
  await tap(device, 'Page Menu')
  await tap(device, 'Page Zoom')
  if (device === 'ipad') {
    const { target } = await findStill(udid, 'Actual Size')
    if (!target.states.includes('disabled')) await press('Actual Size', 1)
    // 115, 125, 150, 175, 200.
    if (size === '200') await press('Zoom In', 5)
    await close(device)
  } else {
    // To the largest, 300, and back: 250, 200, 175, 150, 125, 115, 100.
    await press('Increase text size', 10)
    await press('Decrease text size', size === '200' ? 2 : 7)
    // The two buttons stay open until the page moves.
    await swipe(device, 'up')
    await swipe(device, 'down')
  }
}

/** Each command with how many words it takes after the device. */
const COMMANDS = {
  open: [open, 1],
  read: [read, 1],
  look: [look, 1],
  tap: [tap, 1],
  type: [type, 1],
  scroll: [scroll, 1],
  swipe: [swipe, 2],
  drag: [drag, 2],
  close: [close, 0],
  turn: [turn, 1],
  mode: [mode, 1],
  text: [text, 1],
}

async function main([command, ...words]) {
  if (command === 'start' || command === 'stop') {
    if (words.length) throw new Problem(`${command} takes nothing after it.`)
    await (command === 'start' ? start() : stop())
    return 0
  }
  if (!Object.hasOwn(COMMANDS, command ?? '')) {
    console.log(USAGE)
    return command ? 1 : 0
  }
  const [device, ...rest] = words
  if (!Object.hasOwn(DEVICES, device ?? '')) throw new Problem('Say which device: iphone or ipad.')
  const [carryOut, most] = COMMANDS[command]
  if (rest.length > most) throw new Problem(`That's too much for ${command}. Put a name or a text with spaces in single quotes.`)
  await carryOut(device, ...rest)
  return 0
}

try {
  process.exitCode = await main(process.argv.slice(2))
} catch (error) {
  if (!(error instanceof Problem)) throw error
  console.error(error.message)
  process.exitCode = 1
}
