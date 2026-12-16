// The checks every form shares, in the same words as the server (plan, Decision 4).
// Fields hold text, as inputs do, and each schema turns them into what the API takes.
import { z } from 'zod'

export const MESSAGES = {
  name: 'Enter a name.',
  firstName: 'Enter a first name.',
  choose: 'Choose one from the list.',
  website: 'Enter a web address like company.com.',
  email: 'Enter an email like name@company.com.',
  organization: 'Choose an organization.',
  value: 'Enter a whole number of dollars from $0 to $100,000,000.',
  probability: 'Enter a whole percentage from 0 to 100.',
  fixedProbability: 'Won and Lost have a fixed probability.',
  date: 'Enter a date.',
  dateTime: 'Enter a date and time.',
  description: 'Enter a description.',
} as const

export function tooLong(limit: number): string {
  return `Use ${limit.toLocaleString('en-US')} characters or fewer.`
}

export function requiredText(limit: number, message: string) {
  return z.string().trim().min(1, message).max(limit, tooLong(limit))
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
  .refine((text) => !text || normalizeWebsite(text) !== null, MESSAGES.website)
  .transform((text) => (text ? normalizeWebsite(text) : null))

const EMAIL = /^[^@\s]+@[^@\s.]+(\.[^@\s.]+)+$/

export const email = z
  .string()
  .trim()
  .refine((text) => !text || (text.length <= 254 && EMAIL.test(text)), MESSAGES.email)
  .transform((text) => text || null)

/** "$48,500", "48,500" and "48500" are all 48500. */
export function readWhole(text: string): number | null {
  const plain = text.trim().replace(/^\$/, '').replace(/,/g, '').trim()
  return /^\d+$/.test(plain) ? Number(plain) : null
}

export function wholeNumber(low: number, high: number, message: string) {
  return z
    .string()
    .refine((text) => {
      const number = readWhole(text)
      return number !== null && number >= low && number <= high
    }, message)
    .transform((text) => readWhole(text) as number)
}

/** One from a list, or nothing. */
export function optionalChoice(values: readonly string[]) {
  return z
    .string()
    .refine((value) => value === '' || values.includes(value), MESSAGES.choose)
    .transform((value) => value || null)
}

export function requiredChoice<T extends string>(values: readonly T[]) {
  return z
    .string()
    .refine((value) => values.includes(value as T), MESSAGES.choose)
    .transform((value) => value as T)
}

/** A "2026-12-15" date from an `<input type="date">`. */
export function isDate(text: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(text))
}

export const requiredDate = z.string().refine(isDate, MESSAGES.date)

export const optionalDate = z
  .string()
  .refine((text) => text === '' || isDate(text), MESSAGES.date)
  .transform((text) => text || null)

/** A record chosen from a list: "" for none. */
export const optionalId = z.string().transform((value) => (value ? Number(value) : null))
