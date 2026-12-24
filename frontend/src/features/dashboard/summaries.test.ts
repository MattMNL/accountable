import { describe, expect, it } from 'vitest'
import type { FunnelStep, Month, StageTotals } from '../../api/types'
import { chooseLanguage } from '../../test/language'
import {
  busiestMonths,
  dealsWonSummary,
  funnelHeadline,
  funnelSummary,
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
    expect(dealsWonSummary(year([2, 0, 2, 0, 2], [2, 0, 2, 0, 2]))).toBe('The most were won in January, March and May, 2 in each.')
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

  it("gives the funnel's share of value won", () => {
    const funnel: FunnelStep[] = [
      { stage: 'new', count: 96, value: 2_486_000, carried: null },
      { stage: 'qualified', count: 80, value: 2_032_000, carried: 82 },
      { stage: 'proposal', count: 60, value: 1_604_000, carried: 79 },
      { stage: 'negotiation', count: 41, value: 1_104_000, carried: 69 },
      { stage: 'won', count: 22, value: 566_000, carried: 51 },
    ]
    expect(funnelHeadline(funnel)).toBe('23% of value won')
    expect(funnelSummary(funnel)).toBe('$566,000 of the $2,486,000 added reached Won.')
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

  it('are whole sentences in Dutch and Spanish, with their own order, plurals and amounts', () => {
    /** Spaces that don't break over two lines, as ordinary ones. */
    const plain = (text: string) => text.replaceAll('\u00a0', ' ')
    const months = year([5_000, 0, 9_000], [1, 0, 1])
    const stages: StageTotals[] = [{ stage: 'proposal', count: 8, value: 367_000, expected: 192_100 }]
    const funnel: FunnelStep[] = [
      { stage: 'new', count: 96, value: 2_486_000, carried: null },
      { stage: 'won', count: 22, value: 566_000, carried: 51 },
    ]
    const all = () => [revenueSummary(months), dealsWonSummary(months), stagesSummary(stages), funnelSummary(funnel)].map(plain)
    chooseLanguage('nl')
    expect(all()).toEqual([
      '2 deals gewonnen. De omzet liep van $ 0 in februari tot $ 9.000 in maart.',
      'De meeste zijn gewonnen in januari en maart, 1 per maand.',
      'Offerte heeft de hoogste open waarde: $ 367.000 uit 8 deals.',
      '$ 566.000 van de toegevoegde $ 2.486.000 bereikte Gewonnen.',
    ])
    chooseLanguage('es')
    expect(all()).toEqual([
      '2 negocios ganados. Los ingresos oscilaron entre 0 $ en febrero y 9000 $ en marzo.',
      'Los mejores meses fueron enero y marzo, con 1 cada uno.',
      'Propuesta tiene el mayor valor abierto: 367.000 $ de 8 negocios.',
      '566.000 $ de los 2.486.000 $ añadidos llegaron a Ganado.',
    ])
  })
})

describe("won this month's comparison (Decision 20)", () => {
  it('is up or down on last month, by how much', () => {
    expect(wonComparison(91_000, 80_000)).toEqual({ direction: 'up', percent: 14 })
    expect(wonComparison(70_400, 80_000)).toEqual({ direction: 'down', percent: 12 })
    expect(wonComparison(0, 80_000)).toEqual({ direction: 'down', percent: 100 })
    expect(wonComparison(160_000, 80_000)).toEqual({ direction: 'up', percent: 100 })
  })

  it('is the same, or has nothing to compare with when nothing was won last month', () => {
    expect(wonComparison(91_000, 0).direction).toBe('none')
    expect(wonComparison(0, 0).direction).toBe('none')
    expect(wonComparison(80_000, 80_000).direction).toBe('same')
  })
})
