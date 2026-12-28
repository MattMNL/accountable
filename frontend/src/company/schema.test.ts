import { describe, expect, it } from 'vitest'
import { problemText } from '../lib/problems'
import { chooseLanguage } from '../test/language'
import { changedSettings, SETTINGS_FIELDS, settingsInput, settingsSchema, type SettingsInput, type SettingsValues } from './schema'

const SAVED: SettingsValues = {
  name: 'Quillmere Software',
  address: '12 Quill Street\nSpringfield',
  email: 'hello@quillmere.example',
  phone: '+1 555 0100',
  tax_label: 'Sales tax',
  tax_rate: 8.875,
  payment_terms_days: 30,
  quote_prefix: 'QT-',
  invoice_prefix: 'INV-',
}

const BLANK: SettingsInput = {
  name: 'Quillmere Software',
  address: '',
  email: '',
  phone: '',
  tax_label: '',
  tax_rate: '',
  payment_terms_days: '',
  quote_prefix: '',
  invoice_prefix: '',
}

/** What the API would get for one typed field. */
function read(field: keyof SettingsInput, text: string) {
  return settingsSchema.parse({ ...BLANK, [field]: text })[field]
}

/** What the page says under one typed field, or undefined when it takes it. */
function refusal(field: keyof SettingsInput, text: string): string | undefined {
  const result = settingsSchema.safeParse({ ...BLANK, [field]: text })
  if (result.success) return undefined
  expect(result.error.issues[0]?.path).toEqual([field])
  return problemText(result.error.issues[0]?.message ?? '')
}

const RATE = 'Enter a percentage from 0 to 100, with up to three decimal places, such as 8.875.'
const DAYS = 'Enter a whole number of days from 0 to 365.'
const PREFIX = 'Use only the letters A to Z, digits and hyphens, such as QT-.'

describe("the settings' checks (SET-2)", () => {
  it.each([
    ['name', 120],
    ['address', 500],
    ['phone', 60],
    ['tax_label', 60],
    ['quote_prefix', 10],
    ['invoice_prefix', 10],
  ] as const)('takes a %s of %i characters, and none longer', (field, limit) => {
    expect(read(field, 'x'.repeat(limit))).toBe('x'.repeat(limit))
    expect(refusal(field, 'x'.repeat(limit + 1))).toBe(`Use ${limit} characters or fewer.`)
  })

  it('needs a name, and takes the rest blank, as null', () => {
    expect(refusal('name', '')).toBe('Enter a name.')
    expect(refusal('name', '   ')).toBe('Enter a name.')
    const { name, ...rest } = settingsSchema.parse({ ...BLANK, address: ' \n ', tax_rate: '  ', payment_terms_days: ' ' })
    expect(name).toBe('Quillmere Software')
    expect(Object.values(rest)).toEqual(Array(8).fill(null))
  })

  it("keeps the address's line breaks", () => {
    expect(read('address', ' 12 Quill Street\nSpringfield \n')).toBe('12 Quill Street\nSpringfield')
  })

  it('checks the email, of at most 254 characters', () => {
    const longest = `${'x'.repeat(242)}@company.com`
    expect(read('email', longest)).toBe(longest)
    for (const wrong of [`x${longest}`, 'hello@quillmere', 'hello']) {
      expect(refusal('email', wrong)).toBe('Enter an email like name@company.com.')
    }
  })

  it('reads a rate from 0 to 100 with up to three decimals, with or without a %', () => {
    const typed = { '0': 0, '0.001': 0.001, '8.875': 8.875, '8.50': 8.5, ' 8.875% ': 8.875, '8.875 %': 8.875, '100': 100, '100.000': 100 }
    for (const [text, rate] of Object.entries(typed)) expect(read('tax_rate', text), text).toBe(rate)
    for (const wrong of ['150', '-1', '100.001', '8.8755', '8,875', '%', '8.875%%', '8.', '.5', '1e1', 'eight', 'NaN']) {
      expect(refusal('tax_rate', wrong), wrong).toBe(RATE)
    }
  })

  it('reads a rate the way the page writes it, and refuses the other sign (detail 31)', () => {
    for (const language of ['nl', 'es'] as const) {
      chooseLanguage(language)
      expect(read('tax_rate', '8,875%')).toBe(8.875)
      expect(refusal('tax_rate', '8.875')).toContain('8,875')
    }
  })

  it('takes 0 to 365 whole days, in digits only', () => {
    expect(read('payment_terms_days', '0')).toBe(0)
    expect(read('payment_terms_days', ' 365 ')).toBe(365)
    for (const wrong of ['366', '-1', '1.5', '$30', '30 days', '1,0']) {
      expect(refusal('payment_terms_days', wrong), wrong).toBe(DAYS)
    }
  })

  it('takes only letters, digits and hyphens in a prefix', () => {
    for (const field of ['quote_prefix', 'invoice_prefix'] as const) {
      expect(read(field, ' Qt-2026- ')).toBe('Qt-2026-')
      for (const wrong of ['QT 1', 'É-', 'QT/', 'QT_']) expect(refusal(field, wrong), wrong).toBe(PREFIX)
    }
  })
})

describe("the form's starting values", () => {
  it('shows each setting as text, and a blank one as nothing', () => {
    expect(settingsInput(SAVED)).toEqual({ ...SAVED, tax_rate: '8.875', payment_terms_days: '30' })
    const blank = { ...settingsSchema.parse(BLANK) }
    expect(settingsInput(blank)).toEqual(BLANK)
    expect(settingsInput({ ...blank, tax_rate: 0, payment_terms_days: 0 })).toEqual({ ...BLANK, tax_rate: '0', payment_terms_days: '0' })
  })

  it('writes the rate in the chosen language, and reads it back as it was', () => {
    for (const [language, written] of [
      ['en', '8.875'],
      ['nl', '8,875'],
      ['es', '8,875'],
    ] as const) {
      chooseLanguage(language)
      expect(settingsInput(SAVED).tax_rate).toBe(written)
      expect(settingsSchema.parse(settingsInput(SAVED))).toEqual(SAVED)
    }
  })
})

describe('what a save sends (Decision 51)', () => {
  it('is only what changed, with a cleared setting as null', () => {
    expect(changedSettings({ ...SAVED }, SAVED)).toEqual({})
    expect(changedSettings({ ...SAVED, name: 'Quillmere', tax_rate: 0, phone: null }, SAVED)).toEqual({
      name: 'Quillmere',
      tax_rate: 0,
      phone: null,
    })
  })

  it('can be any of the settings', () => {
    const others: SettingsValues = {
      name: 'B',
      address: 'B',
      email: 'b@b.example',
      phone: 'B',
      tax_label: 'B',
      tax_rate: 1,
      payment_terms_days: 1,
      quote_prefix: 'B',
      invoice_prefix: 'B',
    }
    expect(changedSettings(others, SAVED)).toEqual(others)
    expect([...SETTINGS_FIELDS]).toEqual(Object.keys(settingsSchema.shape))
  })
})
