// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { formatAxisMoney, formatCount, formatMoney, formatNumber, formatPercent, initials, noun } from './format'

describe('money', () => {
  it('shows whole dollars with the sign and no cents', () => {
    expect(formatMoney(48500)).toBe('$48,500')
    expect(formatMoney(0)).toBe('$0')
    expect(formatMoney(100_000_000)).toBe('$100,000,000')
    expect(formatMoney(1234.6)).toBe('$1,235')
  })

  it('shortens amounts on chart axes', () => {
    expect(formatAxisMoney(50_000)).toBe('$50K')
    expect(formatAxisMoney(1_200_000)).toBe('$1.2M')
    expect(formatAxisMoney(12_500)).toBe('$12.5K')
    expect(formatAxisMoney(0)).toBe('$0')
    expect(formatAxisMoney(800)).toBe('$800')
  })
})

describe('counts and percentages', () => {
  it('uses the singular for one and the plural otherwise', () => {
    expect(formatCount(1, 'deal')).toBe('1 deal')
    expect(formatCount(3, 'deal')).toBe('3 deals')
    expect(formatCount(0, 'deal')).toBe('0 deals')
    expect(formatCount(3000, 'contact')).toBe('3,000 contacts')
    expect(formatCount(2, noun('activity', 'activities'))).toBe('2 activities')
    expect(formatCount(1, noun('activity', 'activities'))).toBe('1 activity')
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
