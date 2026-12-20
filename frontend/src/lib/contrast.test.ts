// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { contrast, luminance } from './contrast'

describe('contrast', () => {
  it('is 21:1 for white on black, either way round', () => {
    expect(contrast('#ffffff', '#000000')).toBe(21)
    expect(contrast('#000000', '#fff')).toBe(21)
  })

  it('gives the ratios the spec gives: Midnight on white 12.08:1 and --ink-muted on white 5.15:1', () => {
    expect(contrast('#073b4c', '#ffffff')).toBeCloseTo(12.08, 2)
    expect(contrast('#4d737f', '#ffffff')).toBeCloseTo(5.15, 2)
  })

  it('is 1:1 for a colour on itself', () => {
    expect(contrast('#06d6a0', '#06D6A0')).toBe(1)
  })

  it('refuses what is not a hex colour', () => {
    expect(() => luminance('var(--ink)')).toThrow('Not a hex colour: var(--ink)')
  })
})
