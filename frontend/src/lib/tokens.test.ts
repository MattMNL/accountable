import { afterEach, describe, expect, it } from 'vitest'
import { token } from './tokens'

describe('token', () => {
  afterEach(() => {
    document.documentElement.style.removeProperty('--test-primary')
    document.documentElement.style.removeProperty('--test-missing')
  })

  it("reads a design token's value from the page, once", () => {
    document.documentElement.style.setProperty('--test-primary', ' #06D6A0 ')
    expect(token('--test-primary')).toBe('#06D6A0')
    // Read once: a later change to the page doesn't reach it.
    document.documentElement.style.setProperty('--test-primary', '#000000')
    expect(token('--test-primary')).toBe('#06D6A0')
  })

  it('is empty for a token the page has no value for, and reads it again later', () => {
    expect(token('--test-missing')).toBe('')
    document.documentElement.style.setProperty('--test-missing', '#123456')
    expect(token('--test-missing')).toBe('#123456')
  })
})
