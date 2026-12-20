// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { FunnelStep, Month, StageTotals } from '../../api/types'
import {
  busiestMonths,
  carriedOn,
  dealsWonSummary,
  funnelHeadline,
  funnelSummary,
  joinNames,
  revenueSummary,
  sharePercent,
  stagesSummary,
  wonComparison,
} from './summaries'

const NAMES = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12']

/** Twelve months of 2026 with these values and counts. */
function year(values: number[], counts: number[] = values.map((v) => (v ? 1 : 0))): Month[] {
  return NAMES.map((m, i) => ({ month: `2026-${m}`, value: values[i] ?? 0, count: counts[i] ?? 0 }))
}

const NONE = year(Array(12).fill(0))

describe('chart summaries', () => {
  it('says how far revenue ranged, naming the first lowest and highest months', () => {
    const months = year(
      [33_000, 18_000, 57_000, 41_000, 30_000, 88_000, 12_000, 65_000, 72_000, 47_000, 80_000, 91_000],
      [2, 1, 2, 1, 2, 3, 1, 2, 2, 1, 2, 3],
    )
    expect(revenueSummary(months)).toBe('22 deals won. Revenue ranged from $12,000 in July to $91,000 in December.')
    expect(revenueSummary(NONE)).toBe('Nothing won in the last 12 months.')
    expect(revenueSummary(year(Array(12).fill(5_000)))).toBe('12 deals won. Revenue was $5,000 in every month.')
    expect(revenueSummary(year([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 10_000]))).toBe(
      '1 deal won. Revenue ranged from $0 in January to $10,000 in December.',
    )
  })

  it('names the busiest months for deals won', () => {
    const counts = [2, 1, 2, 1, 2, 3, 1, 2, 2, 1, 2, 3]
    expect(dealsWonSummary(year(counts, counts))).toBe('The most were won in June and December, 3 in each.')
    expect(dealsWonSummary(year([1, 4], [1, 4]))).toBe('The most were won in February: 4 deals.')
    expect(dealsWonSummary(year([1, 1, 1, 1], [1, 1, 1, 1]))).toBe('No month had more than 1 deal.')
    expect(dealsWonSummary(NONE)).toBe('No deals won in the last 12 months.')
    expect([...busiestMonths(year(counts, counts))]).toEqual(['2026-06', '2026-12'])
    expect(busiestMonths(NONE).size).toBe(0)
  })

  it('names the open stage with the most value', () => {
    const stages: StageTotals[] = [
      { stage: 'new', count: 8, value: 160_000, expected: 16_000 },
      { stage: 'qualified', count: 7, value: 233_000, expected: 59_350 },
      { stage: 'proposal', count: 8, value: 367_000, expected: 192_100 },
      { stage: 'negotiation', count: 6, value: 318_500, expected: 246_675 },
    ]
    expect(stagesSummary(stages)).toBe('Proposal holds the most open value: $367,000 from 8 deals.')
    expect(stagesSummary(stages.map((s) => ({ ...s, count: 0, value: 0, expected: 0 })))).toBe('No open deals.')
  })

  it("gives the funnel's share of value won and what carried on", () => {
    const funnel: FunnelStep[] = [
      { stage: 'new', count: 96, value: 2_486_000, carried: null },
      { stage: 'qualified', count: 80, value: 2_032_000, carried: 82 },
      { stage: 'proposal', count: 60, value: 1_604_000, carried: 79 },
      { stage: 'negotiation', count: 41, value: 1_104_000, carried: 69 },
      { stage: 'won', count: 22, value: 566_000, carried: 51 },
    ]
    expect(funnelHeadline(funnel)).toBe('23% of value won')
    expect(funnelSummary(funnel)).toBe('$566,000 of the $2,486,000 added reached Won.')
    expect(carriedOn(funnel[1]!)).toBe('82% carried on')
    expect(carriedOn(funnel[0]!)).toBeNull()
    const empty = funnel.map((step) => ({ ...step, count: 0, value: 0, carried: null }))
    expect(funnelHeadline(empty)).toBeNull()
    expect(funnelSummary(empty)).toBe('No deals added in the last 12 months.')
  })

  it('rounds shares half up, as the server does', () => {
    expect(sharePercent(1, 8)).toBe(13)
    expect(sharePercent(1, 200)).toBe(1)
    expect(sharePercent(1, 3)).toBe(33)
    expect(sharePercent(2, 3)).toBe(67)
    expect(sharePercent(566_000, 2_486_000)).toBe(23)
    expect(sharePercent(5, 0)).toBeNull()
  })

  it('joins names in plain English', () => {
    expect(joinNames(['June'])).toBe('June')
    expect(joinNames(['June', 'December'])).toBe('June and December')
    expect(joinNames(['June', 'August', 'December'])).toBe('June, August and December')
  })
})

describe("won this month's comparison (Decision 20)", () => {
  it('says up or down on last month, by how much', () => {
    expect(wonComparison(91_000, 80_000, 'November')).toMatchObject({
      direction: 'up',
      lead: 'Up 14%',
      tail: 'on November',
      text: 'Up 14% on November',
    })
    expect(wonComparison(70_400, 80_000, 'November').text).toBe('Down 12% on November')
    expect(wonComparison(0, 80_000, 'November').text).toBe('Down 100% on November')
    expect(wonComparison(160_000, 80_000, 'November').text).toBe('Up 100% on November')
  })

  it('says when nothing was won last month, or the same', () => {
    expect(wonComparison(91_000, 0, 'November')).toMatchObject({ direction: 'none', lead: '', text: 'Nothing won in November' })
    expect(wonComparison(0, 0, 'November').text).toBe('Nothing won in November')
    expect(wonComparison(80_000, 80_000, 'November')).toMatchObject({ direction: 'same', text: 'Same as November' })
  })
})
