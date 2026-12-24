import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Dashboard, Figures, Month } from '../../api/types'
import { chooseLanguage } from '../../test/language'
import { renderWithProviders } from '../../test/render'
import { Hero } from './Hero'

const MONTHS: Month[] = [
  { month: '2026-11', value: 80_000, count: 2 },
  { month: '2026-12', value: 91_000, count: 2 },
]

function dashboard(figures: Partial<Figures>, months = MONTHS): Dashboard {
  return {
    today: '2026-12-15',
    figures: {
      open_value: 1_545_000,
      open_count: 30,
      expected: 574_575,
      won_this_month_value: 91_000,
      won_this_month_count: 2,
      won_last_month_value: 80_000,
      won_last_month_count: 2,
      follow_ups_overdue: 0,
      follow_ups_due: 0,
      ...figures,
    },
    months,
    stages: [],
    funnel: [],
    follow_ups: [],
    recent: [],
    late_count: 0,
  }
}

/** A figure's label, value and the line under it, as one text. */
function figure(label: string) {
  return screen.getByText(label, { selector: 'dt' }).parentElement
}

describe('Hero', () => {
  it('shows the open pipeline, the expected revenue, the wins this month and the follow-ups, then the revenue chart', () => {
    renderWithProviders(<Hero data={dashboard({})} counts={{ overdue: 2, due: 4 }} />)
    const hero = screen.getByRole('region', { name: 'Key figures and revenue won' })
    expect(figure('Open pipeline')).toHaveTextContent('Open pipeline$1,545,00030 open deals')
    expect(figure('Expected revenue')).toHaveTextContent('Expected revenue$574,575Value × probability of close')
    expect(figure('Won this month')).toHaveTextContent('Won this month$91,0002 deals · Up 14% on November')
    expect(figure('Follow-ups')).toHaveTextContent('Follow-ups2Overdue4 due in the next 7 days')
    expect(within(hero).getByRole('heading', { name: 'Revenue won, last 12 months' })).toBeInTheDocument()
  })

  it("says when this month's wins are down on last month's", () => {
    renderWithProviders(<Hero data={dashboard({ won_this_month_value: 60_000 })} counts={{ overdue: 0, due: 0 }} />)
    expect(figure('Won this month')).toHaveTextContent('$60,0002 deals · Down 25% on November')
  })

  it("says when this month's wins match last month's, or when last month won nothing", () => {
    const { rerender } = renderWithProviders(<Hero data={dashboard({ won_this_month_value: 80_000 })} counts={{ overdue: 0, due: 0 }} />)
    expect(figure('Won this month')).toHaveTextContent('2 deals · Same as November')
    rerender(<Hero data={dashboard({ won_last_month_value: 0 })} counts={{ overdue: 0, due: 0 }} />)
    expect(figure('Won this month')).toHaveTextContent('2 deals · Nothing won in November')
  })

  it('calls it "last month" when the chart has no month before this one', () => {
    renderWithProviders(<Hero data={dashboard({ won_last_month_value: 0 }, [])} counts={{ overdue: 0, due: 0 }} />)
    expect(figure('Won this month')).toHaveTextContent('Nothing won in last month')
  })

  it('counts the follow-ups without an Overdue mark when none is overdue', () => {
    renderWithProviders(<Hero data={dashboard({})} counts={{ overdue: 0, due: 1 }} />)
    expect(figure('Follow-ups')).toHaveTextContent('Follow-ups0overdue1 due in the next 7 days')
    expect(screen.queryByText('Overdue')).toBeNull()
  })

  it('changes language as it is, with the amounts, the counts and the comparison (LANG-2, LANG-3)', () => {
    renderWithProviders(<Hero data={dashboard({ won_this_month_count: 1 })} counts={{ overdue: 2, due: 4 }} />)
    /** A figure's text, with ordinary spaces for the ones that don't break over two lines. */
    const text = (label: string) => figure(label)?.textContent?.replaceAll('\u00a0', ' ')
    chooseLanguage('nl')
    expect(text('Open pipeline')).toBe('Open pipeline$ 1.545.00030 open deals')
    expect(text('Deze maand gewonnen')).toBe('Deze maand gewonnen$ 91.0001 deal · 14% meer dan in november')
    expect(text('Vervolgacties')).toBe('Vervolgacties2Te laat4 in de komende 7 dagen')
    chooseLanguage('es')
    expect(text('Pipeline abierto')).toBe('Pipeline abierto1.545.000 $30 negocios abiertos')
    expect(text('Ganado este mes')).toBe('Ganado este mes91.000 $1 negocio · 14 % más que en noviembre')
  })
})
