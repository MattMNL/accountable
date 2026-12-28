// What's wrong, as a code until it's drawn (Decision 43). React Hook Form and Zod keep an error as one string. Kept as
// words, it would stay in the language it came in, so it's kept as a code, and an error already under a field changes
// with the language (Decision 4).
import { en } from '../locales/en'
import { t } from './language'

/** The code of a message the catalogues have. */
export type ProblemCode = keyof typeof en.errors

/** The values a message has places for, such as the limit in "Use 120 characters or fewer.". */
export type ProblemValues = Record<string, string | number>

/** The server's code for a message, with its values beside it: `{"code": "too_long", "limit": 120}`. */
export type ServerCode = { code: string } & ProblemValues

function isKnown(code: string): code is ProblemCode {
  return Object.hasOwn(en.errors, code)
}

/** A problem as one string: its code, or the code and its values as JSON. */
export function problem(code: ProblemCode, values: ProblemValues = {}): string {
  return Object.keys(values).length === 0 ? code : JSON.stringify({ code, ...values })
}

/** The server's problem: its code, or its English words when this page doesn't know the code, as when it was opened before
 * the server was updated (Decision 43). */
export function serverProblem(words: string, code: ServerCode | undefined): string {
  if (!code || !isKnown(code.code)) return words
  const { code: known, ...values } = code
  return problem(known, values)
}

function read(message: string): ServerCode {
  return (message.startsWith('{') ? JSON.parse(message) : { code: message }) as ServerCode
}

function words(code: ProblemCode, values: ProblemValues): string {
  // The values come from the server, so TypeScript can't match them with the text's places. The tests do.
  return (t as (key: string, values: ProblemValues) => string)(`errors.${code}`, values)
}

/** The words for a problem, in the chosen language. What isn't a code is the server's own words. */
export function problemText(message: string): string {
  const { code, ...values } = read(message)
  return isKnown(code) ? words(code, values) : message
}

/** A character no text has, to find a name's place in one. */
const PLACE = '\uE000'

/** A problem's words before and after the name it gives, so that the name can be a link. The name goes by its place in the
 * text and not by looking for it, because a product can be called "name" (detail 18). Null when it gives no name. */
export function problemAroundName(message: string, name: string): [before: string, after: string] | null {
  const { code, ...values } = read(message)
  if (isKnown(code)) {
    const [before = '', after] = words(code, { ...values, name: PLACE }).split(PLACE)
    return after === undefined ? null : [before, after]
  }
  // The server's own words don't say where the name is, so it's the last place that has it.
  const at = message.lastIndexOf(name)
  return at < 0 ? null : [message.slice(0, at), message.slice(at + name.length)]
}
