import { describe, expect, it } from 'vitest'
import { initials } from './initials'

describe('initials', () => {
  it.each([
    ['Dana Ortiz', 'DO'],
    ['Cher', 'C'],
    ['Mary Jane van der Berg', 'MB'],
    ['dana.ortiz', 'DO'],
    ['sam_reyes-lee', 'SL'],
    ['  test   user  ', 'TU'],
    ['Émile Zola', 'ÉZ'],
    ['Ångström', 'Å'],
  ])('makes %j into %j', (name, expected) => {
    expect(initials(name)).toBe(expected)
  })

  it('keeps a letter made of more than one character whole', () => {
    expect(initials('E\u0301lodie Roux')).toBe('E\u0301R')
  })

  it('shows a question mark for a name with no letters', () => {
    expect(initials('')).toBe('?')
    expect(initials(' . ')).toBe('?')
  })
})
