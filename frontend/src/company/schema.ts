import { z } from 'zod'
import { formatDecimal } from '../lib/format'
import { email, optionalText, readDecimal, requiredText, tooLong } from '../lib/forms'
import { problem, type ProblemCode } from '../lib/problems'

/** A number that can be blank. Blank is null, and never 0 (detail 31). */
function optionalNumber(read: (text: string) => number | null, high: number, wrong: ProblemCode) {
  return z
    .string()
    .trim()
    .refine((text) => {
      const number = read(text)
      return text === '' || (number !== null && number <= high)
    }, problem(wrong))
    .transform((text) => (text === '' ? null : read(text)))
}

/** "8.875", "8.875%" and "8.875 %" are the same rate (detail 32). */
function readRate(text: string): number | null {
  return readDecimal(text.replace(/%$/, ''))
}

/** Digits only: readWhole is for money, and takes "$30". */
function readDays(text: string): number | null {
  return /^\d+$/.test(text) ? Number(text) : null
}

const prefix = z
  .string()
  .trim()
  .max(10, tooLong(10))
  .regex(/^[A-Za-z0-9-]*$/, problem('enter_prefix'))
  .transform((text) => text || null)

/** SET-2: the company's name, and the rest, which can all be blank. */
export const settingsSchema = z.object({
  name: requiredText(120, 'enter_name'),
  address: optionalText(500),
  email,
  phone: optionalText(60),
  tax_label: optionalText(60),
  tax_rate: optionalNumber(readRate, 100, 'enter_tax_rate'),
  payment_terms_days: optionalNumber(readDays, 365, 'enter_payment_terms'),
  quote_prefix: prefix,
  invoice_prefix: prefix,
})

/** What the form's fields hold, which is all text. */
export type SettingsInput = z.input<typeof settingsSchema>

/** The settings as the API takes and gives them. */
export type SettingsValues = z.output<typeof settingsSchema>

/** The form's fields, in the order they appear. */
export const SETTINGS_FIELDS = [
  'name',
  'address',
  'email',
  'phone',
  'tax_label',
  'tax_rate',
  'payment_terms_days',
  'quote_prefix',
  'invoice_prefix',
] as const satisfies readonly (keyof SettingsInput)[]

/** The settings as the form shows them, with the rate written the chosen language's way (detail 32). */
export function settingsInput(settings: SettingsValues): SettingsInput {
  return {
    name: settings.name,
    address: settings.address ?? '',
    email: settings.email ?? '',
    phone: settings.phone ?? '',
    tax_label: settings.tax_label ?? '',
    tax_rate: settings.tax_rate === null ? '' : formatDecimal(settings.tax_rate),
    payment_terms_days: settings.payment_terms_days === null ? '' : String(settings.payment_terms_days),
    quote_prefix: settings.quote_prefix ?? '',
    invoice_prefix: settings.invoice_prefix ?? '',
  }
}

/** What a save sends: only the settings that differ from the saved ones, so that it leaves what someone else changed
 * alone (Decision 52). */
export function changedSettings(values: SettingsValues, saved: SettingsValues): Partial<SettingsValues> {
  const changes: Partial<SettingsValues> = {}
  for (const field of SETTINGS_FIELDS) {
    if (values[field] !== saved[field]) Object.assign(changes, { [field]: values[field] })
  }
  return changes
}
