import { describe, expect, test } from 'vitest'
import { niceScale } from './chartScale'

describe('niceScale', () => {
  test('steps money in round numbers, as the mockup does', () => {
    // The mockup's revenue: at most $91,000 in a month, in four steps.
    expect(niceScale(91_000, 4)).toEqual({ top: 100_000, ticks: [0, 25_000, 50_000, 75_000, 100_000] })
    expect(niceScale(126_500, 4)).toEqual({ top: 150_000, ticks: [0, 50_000, 100_000, 150_000] })
    expect(niceScale(1_000, 4)).toEqual({ top: 1_000, ticks: [0, 250, 500, 750, 1_000] })
    expect(niceScale(100_000, 4).ticks).toEqual([0, 25_000, 50_000, 75_000, 100_000])
    expect(niceScale(30, 4).ticks).toEqual([0, 10, 20, 30])
  })

  test('steps counts in whole numbers', () => {
    expect(niceScale(3, 3, { integer: true }).ticks).toEqual([0, 1, 2, 3])
    expect(niceScale(7, 3, { integer: true }).ticks).toEqual([0, 3, 6, 9])
    expect(niceScale(12, 3, { integer: true }).ticks).toEqual([0, 5, 10, 15])
    expect(niceScale(1, 3, { integer: true }).ticks).toEqual([0, 1])
  })

  test('small steps add no floating point noise', () => {
    expect(niceScale(0.7, 4).ticks).toEqual([0, 0.2, 0.4, 0.6, 0.8])
  })
})
