import { describe, expect, it } from 'vitest'
import { chooseLanguage } from '../test/language'
import {
  formatAxisMoney,
  formatCount,
  formatDecimal,
  formatMoney,
  formatNumber,
  formatPercent,
  formatPrice,
  initials,
  priceToEdit,
} from './format'

describe('money', () => {
  it('shows whole dollars with the sign and no cents', () => {
    expect(formatMoney(48500)).toBe('$48,500')
    expect(formatMoney(0)).toBe('$0')
    expect(formatMoney(100_000_000)).toBe('$100,000,000')
    expect(formatMoney(1234.6)).toBe('$1,235')
  })

  it('shows a price with its cents, always both decimals (Decision 49)', () => {
    expect([4_950, 120_000, 0, 5, 100_000_000].map(formatPrice)).toEqual(['$49.50', '$1,200.00', '$0.00', '$0.05', '$1,000,000.00'])
  })

  it('starts a price field with the digits alone', () => {
    expect([4_950, 120_000, 0].map(priceToEdit)).toEqual(['49.50', '1200.00', '0.00'])
  })

  it('shortens amounts on chart axes', () => {
    expect(formatAxisMoney(50_000)).toBe('$50K')
    expect(formatAxisMoney(1_200_000)).toBe('$1.2M')
    expect(formatAxisMoney(12_500)).toBe('$12.5K')
    expect(formatAxisMoney(0)).toBe('$0')
    expect(formatAxisMoney(800)).toBe('$800')
  })
})

describe('money, numbers and percentages in each language (LANG-3)', () => {
  /** The spaces beside a sign don't break over two lines. */
  const spaces = (text: string) => text.replaceAll('\u00a0', '~')

  function written() {
    return {
      money: [48_500, 4_850, 0].map(formatMoney).map(spaces),
      price: [4_950, 120_000, 1_234_567].map(formatPrice).map(spaces),
      typed: [4_950, 1_234_567].map(priceToEdit),
      axis: [50_000, 1_200_000].map(formatAxisMoney).map(spaces),
      percent: spaces(formatPercent(25)),
      number: [1_234_567, 3_000].map(formatNumber),
    }
  }

  it('writes them the Dutch way', () => {
    chooseLanguage('nl')
    expect(written()).toEqual({
      money: ['$~48.500', '$~4.850', '$~0'],
      price: ['$~49,50', '$~1.200,00', '$~12.345,67'],
      typed: ['49,50', '12345,67'],
      axis: ['$~50K', '$~1,2~mln.'],
      percent: '25%',
      number: ['1.234.567', '3.000'],
    })
  })

  it('writes them the Spanish way, which groups the digits only from five up', () => {
    chooseLanguage('es')
    expect(written()).toEqual({
      money: ['48.500~$', '4850~$', '0~$'],
      price: ['49,50~$', '1200,00~$', '12.345,67~$'],
      typed: ['49,50', '12345,67'],
      axis: ['50~mil~$', '1,2~M~$'],
      percent: '25~%',
      number: ['1.234.567', '3000'],
    })
  })
})

describe('decimals (detail 32)', () => {
  const written = () => [0, 8, 8.5, 8.875, 0.001, 100].map(formatDecimal)

  it('has up to three of them, with no zeros at the end', () => {
    expect(written()).toEqual(['0', '8', '8.5', '8.875', '0.001', '100'])
  })

  it('has a comma before them in Dutch and Spanish', () => {
    for (const language of ['nl', 'es'] as const) {
      chooseLanguage(language)
      expect(written()).toEqual(['0', '8', '8,5', '8,875', '0,001', '100'])
    }
  })
})

describe('counts and percentages', () => {
  it('uses the singular for one and the plural otherwise', () => {
    expect(formatCount(1, 'deal')).toBe('1 deal')
    expect(formatCount(3, 'deal')).toBe('3 deals')
    expect(formatCount(0, 'deal')).toBe('0 deals')
    expect(formatCount(3000, 'contact')).toBe('3,000 contacts')
    expect(formatCount(2, 'activity')).toBe('2 activities')
    expect(formatCount(1, 'activity')).toBe('1 activity')
  })

  it('counts in Dutch and Spanish, which says "de" after a round million', () => {
    chooseLanguage('nl')
    expect([1, 3, 3000].map((count) => formatCount(count, 'contact'))).toEqual(['1 contact', '3 contacten', '3.000 contacten'])
    chooseLanguage('es')
    expect([1, 3, 1_000_000].map((count) => formatCount(count, 'deal'))).toEqual(['1 negocio', '3 negocios', '1.000.000 de negocios'])
  })

  it('formats numbers and percentages', () => {
    expect(formatNumber(1234567)).toBe('1,234,567')
    expect(formatPercent(25)).toBe('25%')
    expect(formatPercent(100)).toBe('100%')
  })

  it('makes initials from a name', () => {
    expect(initials('Grace Liu')).toBe('GL')
    expect(initials('Grace')).toBe('G')
    expect(initials('Mary Anne de Vries')).toBe('MA')
  })
})
