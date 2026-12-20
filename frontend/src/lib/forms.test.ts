// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  email,
  normalizeWebsite,
  optionalChoice,
  optionalDate,
  optionalId,
  optionalText,
  readWhole,
  requiredChoice,
  requiredText,
  tooLong,
  website,
  wholeNumber,
} from './forms'

function message(result: { success: boolean; error?: { issues: { message: string }[] } }): string | undefined {
  return result.success ? undefined : result.error?.issues[0]?.message
}

describe('the shared form checks', () => {
  it('words the length limits as the server does', () => {
    expect(tooLong(120)).toBe('Use 120 characters or fewer.')
    expect(tooLong(5000)).toBe('Use 5,000 characters or fewer.')
    expect(message(requiredText(120, 'Enter a name.').safeParse('   '))).toBe('Enter a name.')
    expect(message(requiredText(120, 'Enter a name.').safeParse('x'.repeat(121)))).toBe('Use 120 characters or fewer.')
    expect(requiredText(120, 'Enter a name.').parse('  Halcyon Bank ')).toBe('Halcyon Bank')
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
    const value = wholeNumber(0, 100_000_000, 'Enter a whole number of dollars from $0 to $100,000,000.')
    expect(value.parse('0')).toBe(0)
    expect(message(value.safeParse('100000001'))).toBe('Enter a whole number of dollars from $0 to $100,000,000.')
    expect(message(value.safeParse(''))).toBe('Enter a whole number of dollars from $0 to $100,000,000.')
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
