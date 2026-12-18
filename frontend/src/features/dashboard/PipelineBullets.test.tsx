import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { StageTotals } from '../../api/types'
import { renderWithProviders } from '../../test/render'
import { PipelineBullets } from './PipelineBullets'

const STAGES: StageTotals[] = [
  { stage: 'new', count: 8, value: 449_500, expected: 44_950 },
  { stage: 'qualified', count: 8, value: 309_000, expected: 88_200 },
  { stage: 'proposal', count: 7, value: 539_000, expected: 255_800 },
  { stage: 'negotiation', count: 1, value: 247_500, expected: 185_625 },
]

const SUMMARY = 'Proposal holds the most open value: $539,000 from 7 deals.'

function panel() {
  return screen.getByRole('region', { name: 'Open pipeline by stage' })
}

function bullets() {
  return screen.getByRole('group', { name: /^Open pipeline by stage\. / })
}

describe('PipelineBullets', () => {
  it("heads the panel with the open value, and shows each stage's deals, value and expected revenue", () => {
    renderWithProviders(<PipelineBullets stages={STAGES} openValue={1_545_000} lateCount={3} />)
    expect(within(panel()).getByText('$1,545,000')).toBeInTheDocument()
    expect(within(panel()).getByText(SUMMARY)).toBeInTheDocument()
    expect(bullets()).toHaveAccessibleName(`Open pipeline by stage. ${SUMMARY}`)
    expect(within(bullets()).getByText('Negotiation')).toBeInTheDocument()
    expect(within(bullets()).getByText('1 deal')).toBeInTheDocument()
    expect(within(bullets()).getByText('$247,500')).toBeInTheDocument()
    expect(within(bullets()).getByText('$185,625').parentElement).toHaveTextContent('Expected revenue $185,625')
  })

  it('shows the figures of the stage under the pointer, and of the stage the arrow keys choose', async () => {
    const user = userEvent.setup()
    renderWithProviders(<PipelineBullets stages={STAGES} openValue={1_545_000} lateCount={3} />)
    await user.hover(within(bullets()).getByText('Qualified'))
    expect(within(bullets()).getByText('Qualified: $309,000 from 8 deals, expected $88,200')).toBeInTheDocument()
    await user.unhover(within(bullets()).getByText('Qualified'))
    expect(within(bullets()).queryByText(/expected \$/)).toBeNull()
    await user.tab()
    await user.tab()
    expect(bullets()).toHaveFocus()
    await user.keyboard('{End}')
    expect(within(bullets()).getByText('Negotiation: $247,500 from 1 deal, expected $185,625')).toBeInTheDocument()
  })

  it('counts the deals past their close date, and links to the pipeline', () => {
    renderWithProviders(<PipelineBullets stages={STAGES} openValue={1_545_000} lateCount={3} />)
    expect(within(panel()).getByText('3 deals past their close date')).toBeInTheDocument()
    expect(within(panel()).getByText('Late')).toBeInTheDocument()
    expect(within(panel()).getByRole('link', { name: 'Open the pipeline' })).toHaveAttribute('href', '/pipeline')
  })

  it('says when no deal is past its close date', () => {
    renderWithProviders(<PipelineBullets stages={STAGES} openValue={1_545_000} lateCount={0} />)
    expect(within(panel()).getByText('No deals past their close date')).toBeInTheDocument()
    expect(within(panel()).queryByText('Late')).toBeNull()
  })

  it("lists each stage's deals, value and expected revenue as a table", async () => {
    const user = userEvent.setup()
    renderWithProviders(<PipelineBullets stages={STAGES} openValue={1_545_000} lateCount={0} />)
    await user.click(within(panel()).getByRole('button', { name: 'Show as table' }))
    const rows = within(screen.getByRole('table', { name: 'Open pipeline by stage' })).getAllByRole('row')
    expect(rows.map((row) => row.textContent)).toEqual([
      'StageDealsValueExpected revenue',
      'New8$449,500$44,950',
      'Qualified8$309,000$88,200',
      'Proposal7$539,000$255,800',
      'Negotiation1$247,500$185,625',
    ])
  })

  it('says when there are no open deals', () => {
    const empty = STAGES.map((stage) => ({ ...stage, count: 0, value: 0, expected: 0 }))
    renderWithProviders(<PipelineBullets stages={empty} openValue={0} lateCount={0} />)
    expect(within(panel()).getByText('No open deals.')).toBeInTheDocument()
    expect(within(bullets()).getAllByText('0 deals')).toHaveLength(4)
  })
})
