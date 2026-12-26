// @vitest-environment node
// Hover styles are only for a pointer that can hover (A11Y-7). Without that, a button that's tapped on a phone keeps its
// hover colour until something else is tapped, and looks pressed.
import { globSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = path.resolve(import.meta.dirname, '..')

/** Every selector with :hover in it, with its file, and whether it's inside `@media (hover: hover)`. */
function hoverRules() {
  return globSync('**/*.css', { cwd: SRC }).flatMap((file) => {
    const css = readFileSync(path.join(SRC, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    const around: string[] = []
    const rules: { where: string; isGuarded: boolean }[] = []
    // Each opening brace with what's before it, or a closing brace, in the order they're written
    for (const [part, opened] of css.matchAll(/([^{};]*)\{|\}/g)) {
      if (part === '}') around.pop()
      else {
        const selector = opened!.trim().replace(/\s+/g, ' ')
        if (selector.includes(':hover')) rules.push({ where: `${file}: ${selector}`, isGuarded: around.includes('@media (hover: hover)') })
        around.push(selector)
      }
    }
    return rules
  })
}

describe('the hover styles', () => {
  it('are only for a pointer that can hover', () => {
    const rules = hoverRules()
    expect(rules.length).toBeGreaterThan(20)
    expect(rules.filter((rule) => !rule.isGuarded).map((rule) => rule.where)).toEqual([])
  })
})
