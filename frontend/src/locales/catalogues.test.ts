// The type check finds a missing or misspelled text (Decision 42). These find what it can't: a place for a name or a
// number that a translation dropped, and a plural its language needs.
import { globSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { LANGUAGES } from '../lib/language'

type Texts = { [key: string]: string | Texts }

/** Every text of a catalogue by its whole key, such as "language.title". */
function allTexts(texts: Texts, prefix = ''): Map<string, string> {
  return new Map(
    Object.entries(texts).flatMap(([key, value]) =>
      typeof value === 'string' ? [[prefix + key, value] as const] : [...allTexts(value, `${prefix}${key}.`)],
    ),
  )
}

/** What a text has places for: names and numbers such as {{name}}, and links and pills such as <date/>. */
function places(text: string): string[] {
  return [...text.matchAll(/\{\{\s*(\w+)|<\/?(\w+)\s*\/?>/g)].map((match) => match[1] ?? match[0]).sort()
}

const PLURAL = /_(zero|one|two|few|many|other)$/
const catalogues = LANGUAGES.map(({ id, texts }) => ({ id, texts: allTexts(texts as unknown as Texts) }))
const english = catalogues[0]!.texts

/** The code of each problem the server knows, which are all made in an errors.py: the top level's and each area's. */
const serverCodes = globSync('../backend/accountable/{,*/}errors.py').flatMap((file) =>
  [...readFileSync(file, 'utf8').matchAll(/\bProblem\(\s*"(\w+)"/g)].map((match) => match[1]!),
)

it("finds the server's codes", () => {
  expect(serverCodes).toContain('too_long')
  expect(serverCodes).toContain('choose_card')
  expect(serverCodes.length).toBeGreaterThan(20)
})

describe.each(catalogues)('the $id catalogue', ({ id, texts }) => {
  it("has places for the same names and numbers as the English in every text, and no text that's empty", () => {
    const wrong = [...texts].filter(([key, text]) => {
      const source = english.get(key.replace(PLURAL, '_other'))
      if (source === undefined || text.trim() === '') return true
      // "1 deal" may leave its number out, as in "its deal", but no other place.
      const needed = (words: string) => places(words).filter((place) => !(key.endsWith('_one') && place === 'count'))
      return needed(source).join() !== needed(text).join()
    })
    expect(wrong).toEqual([])
  })

  it("has a text for each of the server's codes (Decision 43)", () => {
    const missing = serverCodes.filter((code) => !texts.has(`errors.${code}`))
    expect(missing).toEqual([])
  })

  it('has every plural its language needs, and none it never uses', () => {
    const needed = new Intl.PluralRules(id).resolvedOptions().pluralCategories.toSorted()
    const forms = new Map<string, string[]>()
    for (const key of texts.keys()) {
      const form = PLURAL.exec(key)?.[1]
      if (!form) continue
      const text = key.replace(PLURAL, '')
      forms.set(text, [...(forms.get(text) ?? []), form])
    }
    const wrong = [...forms].filter(([, found]) => found.toSorted().join() !== needed.join())
    expect(wrong).toEqual([])
  })
})
