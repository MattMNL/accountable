import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import type { FilterOption } from '../lib/table'
import { DESKTOP_SIZE, PHONE_SIZE, setWindowSize, TABLET_SIZE } from '../test/screen'
import { FilterButtons } from './FilterButtons'

type Choice = 'all' | 'lead' | 'customer'

const OPTIONS: FilterOption<Choice>[] = [
  { id: 'all', label: 'All', count: 1_240 },
  { id: 'lead', label: 'Lead', count: 24 },
  { id: 'customer', label: 'Customer', count: 0 },
]

function Filter() {
  const [value, setValue] = useState<Choice>('all')
  return (
    <>
      <FilterButtons label="Filter by status" name="Status" options={OPTIONS} value={value} onChange={setValue} />
      <p>Chosen: {value}</p>
    </>
  )
}

describe('FilterButtons', () => {
  it.each([
    ['a tablet', TABLET_SIZE],
    ['a computer', DESKTOP_SIZE],
  ])('are buttons with their counts on %s, the chosen one pressed', async (_name, [width, height]) => {
    setWindowSize(width, height)
    render(<Filter />)
    const buttons = within(screen.getByRole('group', { name: 'Filter by status' })).getAllByRole('button')
    expect(buttons.map((button) => button.textContent)).toEqual(['All1,240', 'Lead24', 'Customer0'])
    expect(buttons[0]).toHaveAttribute('aria-pressed', 'true')
    await userEvent.setup().click(buttons[1]!)
    expect(screen.getByText('Chosen: lead')).toBeInTheDocument()
    expect(buttons[1]).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  })

  it('are a dropdown on a phone, with the same counts', async () => {
    setWindowSize(...PHONE_SIZE)
    render(<Filter />)
    const list = screen.getByRole('combobox', { name: 'Status' })
    const choices = within(list).getAllByRole('option')
    expect(choices.map((option) => option.textContent)).toEqual(['All (1,240)', 'Lead (24)', 'Customer (0)'])
    expect(list).toHaveDisplayValue('All (1,240)')
    await userEvent.setup().selectOptions(list, 'Lead (24)')
    expect(screen.getByText('Chosen: lead')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
