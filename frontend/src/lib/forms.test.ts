import { describe, expect, it } from 'vitest'
import { chooseLanguage } from '../test/language'
import { formatDecimal, formatMoney, formatPrice, priceToEdit } from './format'
import {
  centsNumber,
  email,
  normalizeWebsite,
  optionalChoice,
  optionalDate,
  optionalId,
  optionalText,
  readCents,
  readDecimal,
  readWhole,
  requiredChoice,
  requiredText,
  tooLong,
  website,
  wholeNumber,
} from './forms'
import { problemText } from './problems'

function message(result: { success: boolean; error?: { issues: { message: string }[] } }): string | undefined {
  return result.success ? undefined : problemText(result.error?.issues[0]?.message ?? '')
}

describe('the shared form checks', () => {
  it('words the length limits as the server does', () => {
    expect(problemText(tooLong(120))).toBe('Use 120 characters or fewer.')
    expect(problemText(tooLong(5000))).toBe('Use 5,000 characters or fewer.')
    expect(message(requiredText(120, 'enter_name').safeParse('   '))).toBe('Enter a name.')
    expect(message(requiredText(120, 'enter_name').safeParse('x'.repeat(121)))).toBe('Use 120 characters or fewer.')
    expect(requiredText(120, 'enter_name').parse('  Halcyon Bank ')).toBe('Halcyon Bank')
    expect(optionalText(60).parse('  ')).toBeNull()
  })

  it('adds https:// to a website and refuses one without a dot', () => {
    expect(normalizeWebsite('halcyon.example')).toBe('https://halcyon.example')
    expect(normalizeWebsite('http://halcyon.example/about')).toBe('http://halcyon.example/about')
    expect(normalizeWebsite('halcyon')).toBeNull()
    expect(normalizeWebsite('halcyon bank.com')).toBeNull()
    expect(website.parse('')).toBeNull()
    expect(message(website.safeParse('localhost'))).toBe('Enter a web address like company.com.')
  })

  it('checks an email', () => {
    expect(email.parse(' grace@halcyon.example ')).toBe('grace@halcyon.example')
    expect(email.parse('')).toBeNull()
    for (const bad of ['grace', 'grace@', 'grace@halcyon', 'gr ace@halcyon.example']) {
      expect(message(email.safeParse(bad))).toBe('Enter an email like name@company.com.')
    }
  })

  it('reads whole dollars, with or without the sign and commas', () => {
    expect(readWhole('$48,500')).toBe(48500)
    expect(readWhole(' 48500 ')).toBe(48500)
    expect(readWhole('48.5')).toBeNull()
    expect(readWhole('-5')).toBeNull()
    expect(readWhole('$ 1,048,500')).toBe(1_048_500)
    const value = wholeNumber(0, 100_000_000, 'enter_value')
    expect(value.parse('0')).toBe(0)
    expect(message(value.safeParse('100000001'))).toBe('Enter a whole number of dollars from $0 to $100,000,000.')
    expect(message(value.safeParse(''))).toBe('Enter a whole number of dollars from $0 to $100,000,000.')
  })

  it('reads an amount the way its language writes it, and refuses it in another (detail 29)', () => {
    const typed = [
      '48500',
      '$48500',
      '$48,500',
      '48,500',
      '$ 48.500',
      '48.500 $',
      '48.500',
      '48500.00',
      '48500,00',
      '48,5',
      '48.5',
      '4,8500',
      '$',
      '1 000',
    ]
    const read = () => typed.filter((text) => readWhole(text) === 48_500)
    const refused = () => typed.filter((text) => readWhole(text) === null)
    const never = ['48500.00', '48500,00', '48,5', '48.5', '4,8500', '$', '1 000']

    expect(read()).toEqual(['48500', '$48500', '$48,500', '48,500'])
    expect(refused()).toEqual(['$ 48.500', '48.500 $', '48.500', ...never])
    for (const language of ['nl', 'es'] as const) {
      chooseLanguage(language)
      expect(read()).toEqual(['48500', '$48500', '$ 48.500', '48.500 $', '48.500'])
      expect(refused()).toEqual(['$48,500', '48,500', ...never])
    }
  })

  it('reads every amount as the app itself writes it', () => {
    for (const language of ['en', 'nl', 'es'] as const) {
      chooseLanguage(language)
      expect([0, 950, 4_850, 48_500, 100_000_000].map(formatMoney).map(readWhole)).toEqual([0, 950, 4_850, 48_500, 100_000_000])
    }
  })

  it('reads a price the way its language writes it, with exactly two digits for the cents (detail 29)', () => {
    const typed = ['49.50', '$49.50', '49.50$', '$ 49.50', '49,50', '$ 49,50', '49,50 $', '€49.50']
    const read = () => typed.filter((text) => readCents(text) === 4_950)
    const refused = () => typed.filter((text) => readCents(text) === null)
    expect(read()).toEqual(['49.50', '$49.50', '49.50$', '$ 49.50'])
    expect(refused()).toEqual(['49,50', '$ 49,50', '49,50 $', '€49.50'])
    for (const language of ['nl', 'es'] as const) {
      chooseLanguage(language)
      expect(read()).toEqual(['49,50', '$ 49,50', '49,50 $'])
      expect(refused()).toEqual(['49.50', '$49.50', '49.50$', '$ 49.50', '€49.50'])
    }
  })

  it('reads the separators and the cents of a larger price, and a price without cents', () => {
    const english = ['1,200.00', '1200.00', '1,200', '1200', '$1,200.00', '$1200']
    const others = ['1.200,00', '1200,00', '1.200', '1200', '$ 1.200,00', '1.200,00 $']
    expect(english.map(readCents)).toEqual(english.map(() => 120_000))
    for (const language of ['nl', 'es'] as const) {
      chooseLanguage(language)
      expect(others.map(readCents)).toEqual(others.map(() => 120_000))
    }
  })

  it('refuses a price that could mean something else, in every language', () => {
    const never = [
      '49.5',
      '49,5',
      '49.',
      '49,',
      '.50',
      ',50',
      '49.500,00.00',
      '49.50.00',
      '49,50,00',
      '12,00.50',
      '-1',
      '1e3',
      '$',
      '',
      '49 50',
    ]
    for (const language of ['en', 'nl', 'es'] as const) {
      chooseLanguage(language)
      expect(never.filter((text) => readCents(text) !== null)).toEqual([])
    }
  })

  it('reads every price as the app itself writes it, to the cent', () => {
    // Worked out with decimals, $0.29, $1.15 and $4.35 would each come just short of their cents.
    const prices = [0, 1, 29, 115, 435, 4_950, 120_000, 1_234_567, 100_000_000]
    for (const language of ['en', 'nl', 'es'] as const) {
      chooseLanguage(language)
      expect(prices.map(formatPrice).map(readCents)).toEqual(prices)
      expect(prices.map(priceToEdit).map(readCents)).toEqual(prices)
    }
  })

  it('keeps a price between its limits', () => {
    const price = centsNumber(0, 100_000_000, 'enter_price')
    expect(price.parse('0')).toBe(0)
    expect(price.parse('1,000,000.00')).toBe(100_000_000)
    for (const wrong of ['1,000,000.01', '', '49,50', '99999999999999999999']) {
      expect(message(price.safeParse(wrong))).toBe('Enter a price from $0.00 to $1,000,000.00, such as $49.50.')
    }
  })

  it('reads up to three decimals with the sign its language uses, and refuses the other one (detail 32)', () => {
    const typed = ['8.875', '8,875', '8.5', '8,5', ' 8 ']
    const read = () => typed.map(readDecimal)
    expect(read()).toEqual([8.875, null, 8.5, null, 8])
    for (const language of ['nl', 'es'] as const) {
      chooseLanguage(language)
      expect(read()).toEqual([null, 8.875, null, 8.5, 8])
    }
  })

  it("doesn't read a fourth decimal, a loose sign or anything else as a decimal number", () => {
    for (const language of ['en', 'nl'] as const) {
      chooseLanguage(language)
      const sign = language === 'en' ? '.' : ','
      const wrong = [`8${sign}8755`, `8${sign}`, `${sign}5`, `1${sign}2${sign}3`, sign, '', '-1', '1e1', '0x1', 'Infinity', '8 5']
      expect(wrong.filter((text) => readDecimal(text) !== null)).toEqual([])
    }
  })

  it('reads every decimal number as the app itself writes it', () => {
    const numbers = [0, 0.001, 1.001, 8.875, 16.1, 99.999, 100, 12_345.678]
    for (const language of ['en', 'nl', 'es'] as const) {
      chooseLanguage(language)
      expect(numbers.map(formatDecimal).map(readDecimal)).toEqual(numbers)
    }
  })

  it('checks dates', () => {
    expect(optionalDate.parse('')).toBeNull()
    expect(optionalDate.parse('2026-12-15')).toBe('2026-12-15')
    expect(message(optionalDate.safeParse('15/12/2026'))).toBe('Enter a date.')
  })

  it('refuses a website the browser cannot read as an address', () => {
    expect(normalizeWebsite('https://[halcyon.example')).toBeNull()
  })

  it('takes one from a list, or nothing where nothing is allowed', () => {
    const industry = optionalChoice(['Healthcare', 'Retail'])
    expect(industry.parse('Healthcare')).toBe('Healthcare')
    expect(industry.parse('')).toBeNull()
    expect(message(industry.safeParse('Mining'))).toBe('Choose one from the list.')
    const stage = requiredChoice(['new', 'won'] as const)
    expect(stage.parse('won')).toBe('won')
    expect(message(stage.safeParse(''))).toBe('Choose one from the list.')
  })

  it('reads a chosen record as its id, or null for none', () => {
    expect(optionalId.parse('12')).toBe(12)
    expect(optionalId.parse('')).toBeNull()
  })
})
