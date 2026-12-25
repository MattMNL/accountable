// @vitest-environment node
// What a first visit downloads (PERF-4, Decision 45), measured on a real build, in a temporary folder.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { build } from 'vite'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

const FRONTEND = fileURLToPath(new URL('..', import.meta.url))
/** A class that Recharts gives what it draws, so it's in the build wherever Recharts is. */
const RECHARTS = 'recharts-cartesian-grid'

let folder = ''
let page = ''

/** The built files, such as "assets/index-abc123.js", with one ending. */
function built(ending: string): string[] {
  return fs
    .readdirSync(path.join(folder, 'assets'))
    .filter((name) => name.endsWith(ending))
    .map((name) => `assets/${name}`)
}

const read = (name: string) => fs.readFileSync(path.join(folder, name), 'utf8')
const kilobytes = (names: string[]) => names.reduce((total, name) => total + gzipSync(read(name)).length, 0) / 1000

/** The files that index.html names, so every page loads them. */
const onEveryPage = (ending: string) => built(ending).filter((name) => page.includes(name))

beforeAll(async () => {
  folder = fs.mkdtempSync(path.join(os.tmpdir(), 'accountable-build-'))
  // Vitest sets this to "test", which would build in React's larger development version.
  vi.stubEnv('NODE_ENV', 'production')
  await build({ root: FRONTEND, mode: 'production', logLevel: 'error', build: { outDir: folder, emptyOutDir: true } })
  page = read('index.html')
}, 60_000)

afterAll(() => {
  vi.unstubAllEnvs()
  fs.rmSync(folder, { recursive: true, force: true })
})

describe('what every page loads (PERF-4)', () => {
  it('leaves the code that draws the charts in a file of its own', () => {
    const withCharts = built('.js').filter((name) => read(name).includes(RECHARTS))
    expect(withCharts).toHaveLength(1)
    expect(onEveryPage('.js').length).toBeGreaterThan(0)
    expect(onEveryPage('.js')).not.toContain(withCharts[0])
  })

  it('has at most 350 kB of JavaScript, compressed', () => {
    expect(kilobytes(onEveryPage('.js'))).toBeGreaterThan(50)
    expect(kilobytes(onEveryPage('.js'))).toBeLessThanOrEqual(350)
  })

  it('has at most 15 kB of CSS, compressed, with no font files inside it', () => {
    const styles = onEveryPage('.css')
    expect(styles.length).toBeGreaterThan(0)
    expect(styles.filter((name) => read(name).includes('data:font'))).toEqual([])
    expect(kilobytes(styles)).toBeLessThanOrEqual(15)
  })
  it('says which letters each file of a font has, where a font has more than one', () => {
    // Without that, the file with the accented letters also draws the ordinary ones, spaced differently.
    const faces = onEveryPage('.css').flatMap((name) => read(name).match(/@font-face\{[^}]*\}/g) ?? [])
    const fontOf = (face: string) => `${/font-family:([^;]*)/.exec(face)?.[1]} ${/font-weight:([^;]*)/.exec(face)?.[1]}`
    const sharing = faces.filter((face) => faces.filter((other) => fontOf(other) === fontOf(face)).length > 1)
    expect(sharing.length).toBeGreaterThan(0)
    expect(sharing.filter((face) => !face.includes('unicode-range')).map(fontOf)).toEqual([])
  })
})
