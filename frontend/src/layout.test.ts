// @vitest-environment node
// The frontend's layout (Decision 47): the top level holds what every area needs and imports no area, and no other area
// imports crm/. The tests, and their helpers in test/, may import anything.
import { globSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = import.meta.dirname
/** The folders at the top level that aren't a business area. Any other folder is one, a new one too. */
const NOT_AREAS = new Set(['api', 'auth', 'components', 'lib', 'locales', 'styles', 'test'])
/** The file that puts the app together from its areas. */
const ASSEMBLY = ['App.tsx']

/** What a file imports from another: `from '…'`, `import '…'`, `import('…')`, and CSS's `composes: … from '…'` and `@import`. */
const IMPORTS = /\b(?:from|import)\s*\(?\s*(?:url\()?['"](\.[^'"]+)['"]/g

const files = globSync('**/*.{ts,tsx,css}', { cwd: SRC })
  .map((file) => file.split(path.sep).join('/'))
  .filter((file) => !/\.test\.tsx?$/.test(file) && !file.startsWith('test/'))

/** The area a file is in, or null at the top level. */
function areaOf(file: string): string | null {
  const [folder, inside] = file.split('/')
  return folder && inside !== undefined && !NOT_AREAS.has(folder) ? folder : null
}

/** The areas a file imports, other than its own. */
function otherAreas(file: string): string[] {
  const imported = [...readFileSync(path.join(SRC, file), 'utf8').matchAll(IMPORTS)].map((match) =>
    areaOf(path.posix.join(path.posix.dirname(file), match[1]!)),
  )
  return imported.filter((area): area is string => area !== null && area !== areaOf(file))
}

describe('the layout', () => {
  it('has a top level that imports no area, apart from the file that puts the app together', () => {
    const topLevel = files.filter((file) => areaOf(file) === null)
    expect(topLevel.length).toBeGreaterThan(80)
    expect(topLevel.filter((file) => otherAreas(file).length > 0)).toEqual(ASSEMBLY)
  })

  it('has no other area that imports crm/', () => {
    const inAreas = files.filter((file) => areaOf(file) !== null)
    expect(inAreas.some((file) => areaOf(file) === 'crm')).toBe(true)
    expect(inAreas.filter((file) => otherAreas(file).includes('crm'))).toEqual([])
  })
})
