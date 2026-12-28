// The checks every form shares, with the same codes as the server's, which `problemText` puts into words as they're drawn
// (Decision 4). Fields hold text, as inputs do, and each schema turns them into what the API takes.
import { z } from 'zod'
import { perLanguage } from './language'
import { problem, type ProblemCode } from './problems'

/** Text over its limit, such as 5,000 characters for notes. */
export function tooLong(limit: number): string {
  return problem('too_long', { limit })
}

export function requiredText(limit: number, missing: ProblemCode) {
  return z.string().trim().min(1, problem(missing)).max(limit, tooLong(limit))
}

/** Empty text is sent as null. */
export function optionalText(limit: number) {
  return z
    .string()
    .trim()
    .max(limit, tooLong(limit))
    .transform((text) => text || null)
}

/** "company.com" becomes "https://company.com", as the server does. */
export function normalizeWebsite(text: string): string | null {
  const value = /^https?:\/\//i.test(text) ? text : `https://${text}`
  if (value.length > 300 || /\s/.test(value)) return null
  try {
    const host = new URL(value).hostname
    return /^[^.]+(\.[^.]+)+$/.test(host) ? value : null
  } catch {
    return null
  }
}

export const website = z
  .string()
  .trim()
  .refine((text) => !text || normalizeWebsite(text) !== null, problem('enter_website'))
  .transform((text) => (text ? normalizeWebsite(text) : null))

const EMAIL = /^[^@\s]+@[^@\s.]+(\.[^@\s.]+)+$/

export const email = z
  .string()
  .trim()
  .refine((text) => !text || (text.length <= 254 && EMAIL.test(text)), problem('enter_email'))
  .transform((text) => text || null)

/** What the chosen language puts between groups of three digits: "," or ".". */
const separator = perLanguage(
  (locale) => new Intl.NumberFormat(locale).formatToParts(1_000_000).find((part) => part.type === 'group')?.value,
)

/** "$48,500", "48,500" and "48500" are all 48500, and so are "$ 48.500" in Dutch and "48.500 $" in Spanish. A separator
 * counts only between groups of three digits, so an amount that means something else in another language is refused
 * rather than guessed at (detail 29). */
export function readWhole(text: string): number | null {
  const plain = text
    .trim()
    .replace(/^\$\s*|\s*\$$/, '')
    .split(separator() ?? ',')
  const isGrouped = /^\d{1,3}$/.test(plain[0] ?? '') && plain.slice(1).every((group) => /^\d{3}$/.test(group))
  return isGrouped || (plain.length === 1 && /^\d+$/.test(plain[0] ?? '')) ? Number(plain.join('')) : null
}

/** What the chosen language puts before the decimals: "." or ",". */
const decimalSign = perLanguage((locale) => new Intl.NumberFormat(locale).formatToParts(0.5).find((part) => part.type === 'decimal')?.value)

/** "8.875" in English and "8,875" in Dutch and Spanish are both 8.875. It reads up to three decimals, as formatDecimal
 * writes them. The other language's sign is refused rather than guessed at (detail 31). */
export function readDecimal(text: string): number | null {
  const [whole = '', decimals, ...rest] = text.trim().split(decimalSign() ?? '.')
  const isNumber = /^\d+$/.test(whole) && (decimals === undefined || /^\d{1,3}$/.test(decimals)) && rest.length === 0
  return isNumber ? Number(`${whole}.${decimals ?? 0}`) : null
}

export function wholeNumber(low: number, high: number, wrong: ProblemCode) {
  return z
    .string()
    .refine((text) => {
      const number = readWhole(text)
      return number !== null && number >= low && number <= high
    }, problem(wrong))
    .transform((text) => readWhole(text) as number)
}

/** One from a list, or nothing. */
export function optionalChoice(values: readonly string[]) {
  return z
    .string()
    .refine((value) => value === '' || values.includes(value), problem('choose_from_list'))
    .transform((value) => value || null)
}

export function requiredChoice<T extends string>(values: readonly T[]) {
  return z
    .string()
    .refine((value) => values.includes(value as T), problem('choose_from_list'))
    .transform((value) => value as T)
}

/** A "2026-12-15" date from an `<input type="date">`. */
export function isDate(text: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(text))
}

export const requiredDate = z.string().refine(isDate, problem('enter_date'))

export const optionalDate = z
  .string()
  .refine((text) => text === '' || isDate(text), problem('enter_date'))
  .transform((text) => text || null)

/** A record chosen from a list: "" for none. */
export const optionalId = z.string().transform((value) => (value ? Number(value) : null))
