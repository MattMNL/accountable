// @vitest-environment node
// Every size in a media query is one of the three layouts', written as in lib/screen.ts
// (Decision 38), so the CSS and the code never disagree about which layout a window gets.
import { globSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { SCREEN_QUERIES } from '../lib/screen'

const SRC = path.resolve(import.meta.dirname, '..')

/** Each @media condition about the window's size in the app's CSS, with the file it's in. */
function sizeQueries(): { file: string; query: string }[] {
  return globSync('**/*.css', { cwd: SRC }).flatMap((file) => {
    const css = readFileSync(path.join(SRC, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    return [...css.matchAll(/@media\s+([^{]+)\{/g)]
      .map(([, query]) => ({ file, query: query!.trim().replace(/\s+/g, ' ') }))
      .filter(({ query }) => /width|height|orientation|aspect-ratio/.test(query))
  })
}

describe('the media queries', () => {
  it("only use the three layouts' sizes, the same as in lib/screen.ts", () => {
    const agreed: string[] = Object.values(SCREEN_QUERIES)
    const found = sizeQueries()
    expect(found.length).toBeGreaterThan(0)
    expect(found.filter(({ query }) => !agreed.includes(query)).map(({ file, query }) => `${file}: ${query}`)).toEqual([])
  })
})
