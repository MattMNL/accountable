// @vitest-environment node
// The colour tokens in both modes (A11Y-3, GEN-6): text meets 4.5:1, and in dark mode the field
// outlines, icons and chart marks meet 3:1, which axe doesn't measure. Light mode's marks are in
// the spec as they are: Marigold is too light for thin lines on white, so they all have labels.
import { globSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { contrast } from '../lib/contrast'

const SRC = path.resolve(import.meta.dirname, '..')
const TOKENS = path.join('styles', 'tokens.css')

/** Every stylesheet in src, by its path from there. */
function stylesheets(): [string, string][] {
  return globSync('**/*.css', { cwd: SRC }).map((file) => [file, readFileSync(path.join(SRC, file), 'utf8')])
}

/** A colour written out: hex, rgb() or hsl(), or hex inside an SVG's address, such as a caret's. */
const WRITTEN_COLOUR = /#[0-9a-f]{3,8}\b|%23[0-9a-f]{6}\b|\b(?:rgba?|hsla?)\(/gi

type Mode = 'light' | 'dark'

/** The custom properties set in a block of tokens.css, by name. */
function declarations(block: string): Map<string, string> {
  return new Map([...block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(([, name, value]) => [name!, value!.trim()]))
}

// Without its comments, which name tokens too.
const css = readFileSync(path.join(SRC, TOKENS), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const LIGHT_START = css.indexOf(':root {')
const DARK_START = css.indexOf(":root[data-theme='dark'] {")
if (LIGHT_START < 0 || DARK_START < LIGHT_START) throw new Error('tokens.css needs :root, then the dark block after it.')
const light = declarations(css.slice(LIGHT_START, DARK_START))
const dark = declarations(css.slice(DARK_START))

/** A token's value in a mode, following var() to the token it names, as the browser does. */
function resolve(name: string, mode: Mode): string {
  const value = (mode === 'dark' ? dark.get(name) : undefined) ?? light.get(name)
  if (value === undefined) throw new Error(`tokens.css has no ${name}`)
  const alias = /^var\((--[\w-]+)\)$/.exec(value)
  return alias ? resolve(alias[1]!, mode) : value
}

type Pair = [foreground: string, background: string]

/** Each pair below its ratio in a mode, with what it measured. */
function failures(pairs: Pair[], ratio: number, mode: Mode): string[] {
  return pairs
    .map(([foreground, background]) => ({
      foreground,
      background,
      measured: contrast(resolve(foreground, mode), resolve(background, mode)),
    }))
    .filter(({ measured }) => measured < ratio)
    .map(({ foreground, background, measured }) => `${foreground} on ${background}: ${measured.toFixed(2)}:1`)
}

const TINTS = ['--tint-green', '--tint-marigold', '--tint-coral', '--tint-cerulean', '--tint-raspberry']
const COLUMNS = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'].map((stage) => `--column-${stage}`)
const STAGES = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'].map((stage) => `--stage-${stage}`)

/** Text and what it sits on: 4.5:1 in both modes. */
const TEXT: Pair[] = [
  ...['--ink', '--ink-muted', '--link', '--primary-text', '--marigold-text', '--coral-text', '--danger-text'].flatMap((text): Pair[] => [
    [text, '--page'],
    [text, '--panel'],
  ]),
  ...[...TINTS, ...COLUMNS].map((tint): Pair => ['--ink', tint]),
  ['--on-strong', '--raspberry-strong'],
  ['--on-strong', '--cerulean-strong'],
  ['--on-inverse', '--inverse'],
  ['--on-inverse-muted', '--inverse'],
  ['--on-primary', '--primary'],
  ['--ink-on-dark', '--hero'],
  ['--ink-on-dark-muted', '--hero'],
]

/** Field outlines, icons and chart marks, and what they sit on: 3:1 in dark mode. */
const MARKS: Pair[] = [
  ['--neutral-mark', '--page'],
  ['--neutral-mark', '--panel'],
  ['--primary', '--hero'],
  ['--primary-text', '--panel'],
  ...STAGES.map((stage): Pair => [stage, '--panel']),
  ...STAGES.slice(0, 4).map((stage): Pair => ['--expected-mark', stage]),
  ['--expected-mark', '--expected-key-ground'],
  ['--on-inverse-success', '--inverse'],
  ['--on-inverse', '--inverse'],
  ['--danger-text', '--tint-raspberry'],
  ['--checkbox-tick', '--checkbox-checked'],
  ['--panel', '--neutral-mark'],
  ['--panel', '--primary-text'],
  ['--focus-ring', '--page'],
  ['--focus-ring', '--panel'],
  ['--focus-ring-on-dark', '--hero'],
  ['--focus-ring-on-inverse', '--inverse'],
]

/** Colour tokens with one value for both modes: the brand's fills and the text on them, and the
 * Midnight hero with everything on it. */
const SAME_IN_BOTH = new Set([
  '--primary',
  '--primary-hover',
  '--on-primary',
  '--marigold',
  '--coral',
  '--cerulean',
  '--cerulean-strong',
  '--raspberry',
  '--raspberry-strong',
  '--danger-hover',
  '--on-strong',
  '--expected-mark',
  '--hero',
  '--ink-on-dark',
  '--ink-on-dark-muted',
  '--hero-rule',
  '--hero-hover',
  '--chart-grid-on-dark',
  '--chart-crosshair-on-dark',
])

describe('the colour tokens', () => {
  it('give text 4.5:1 in dark mode', () => {
    expect(failures(TEXT, 4.5, 'dark')).toEqual([])
  })

  it('give text 4.5:1 in light mode', () => {
    expect(failures(TEXT, 4.5, 'light')).toEqual([])
  })

  it('give field outlines, icons, chart marks and the focus ring 3:1 in dark mode', () => {
    expect(failures(MARKS, 3, 'dark')).toEqual([])
  })

  it('give every colour a dark value, unless it is the same in both modes', () => {
    const colours = [...light].filter(([, value]) => new RegExp(WRITTEN_COLOUR.source, 'i').test(value)).map(([name]) => name)
    expect(colours.length).toBeGreaterThan(40)
    expect(colours.filter((name) => !dark.has(name) && !SAME_IN_BOTH.has(name))).toEqual([])
    expect([...SAME_IN_BOTH].filter((name) => dark.has(name) || !light.has(name))).toEqual([])
    expect([...dark.keys()].filter((name) => !light.has(name))).toEqual([])
  })

  it('are the only place a colour is written: no other CSS file holds hex, rgb() or hsl()', () => {
    const others = stylesheets().filter(([file]) => file !== TOKENS)
    expect(others.length).toBeGreaterThan(20)
    const found = others.flatMap(([file, text]) => (text.match(WRITTEN_COLOUR) ?? []).map((colour) => `${file}: ${colour}`))
    expect(found).toEqual([])
  })
})
