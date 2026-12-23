import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLocation } from 'react-router'
import { describe, expect, it } from 'vitest'
import type { Contact } from '../../api/types'
import { noun } from '../../lib/format'
import type { ColumnSpec, SortState } from '../../lib/table'
import { useTableParams } from '../../lib/useTableParams'
import { giveElementsHeight } from '../../test/layout'
import { makeContact } from '../../test/records'
import { renderWithProviders } from '../../test/render'
import { PHONE_SIZE, setWindowSize } from '../../test/screen'
import { DataTable } from './DataTable'
import { SortBy } from './SortBy'

const COLUMNS: ColumnSpec<Contact>[] = [
  { id: 'name', header: 'Name', kind: 'text', value: (c) => c.name },
  { id: 'job_title', header: 'Job title', kind: 'text', value: (c) => c.job_title },
]
const COLUMN_IDS = COLUMNS.map((column) => column.id)
const DEFAULT_SORT: SortState = { id: 'name', desc: false }

const CONTACTS = [
  makeContact({ id: 1, first_name: 'Grace', last_name: null, job_title: 'Buyer' }),
  makeContact({ id: 2, first_name: 'Aisha', last_name: null, job_title: 'Owner' }),
  makeContact({ id: 3, first_name: 'Ben', last_name: null, job_title: 'Analyst' }),
]

function Page() {
  const table = useTableParams({ columns: COLUMN_IDS, defaultSort: DEFAULT_SORT })
  return (
    <>
      <p data-testid="address">{useLocation().search}</p>
      <SortBy columns={COLUMNS} sort={table.sort} onSortChange={table.setSort} />
      <DataTable
        label="Contacts"
        noun={noun('contact')}
        rows={CONTACTS}
        total={CONTACTS.length}
        columns={COLUMNS}
        search=""
        sort={table.sort}
        onSortChange={table.setSort}
        getRowId={(c) => String(c.id)}
        rowName={(c) => c.name}
      />
    </>
  )
}

function names() {
  return within(screen.getByRole('list', { name: 'Contacts' }))
    .getAllByRole('heading')
    .map((heading) => heading.textContent)
}

describe('SortBy', () => {
  giveElementsHeight()

  it("lists the table's columns, and sorts by the one chosen, which the address keeps", async () => {
    setWindowSize(...PHONE_SIZE)
    const user = userEvent.setup()
    renderWithProviders(<Page />)
    const list = screen.getByRole('combobox', { name: 'Sort by' })
    expect(list).toHaveDisplayValue('Name')
    expect(
      within(list)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Name', 'Job title'])
    expect(names()).toEqual(['Aisha', 'Ben', 'Grace'])

    await user.selectOptions(list, 'Job title')
    expect(names()).toEqual(['Ben', 'Grace', 'Aisha'])
    expect(screen.getByTestId('address')).toHaveTextContent('?sort=job_title')
  })

  it('reverses the order with a button that says which way it goes, and keeps it for the next field', async () => {
    setWindowSize(...PHONE_SIZE)
    const user = userEvent.setup()
    renderWithProviders(<Page />)
    await user.click(screen.getByRole('button', { name: 'Sort direction: Ascending' }))
    expect(screen.getByRole('button', { name: 'Sort direction: Descending' })).toHaveTextContent('Descending')
    expect(names()).toEqual(['Grace', 'Ben', 'Aisha'])
    expect(screen.getByTestId('address')).toHaveTextContent('?sort=-name')

    await user.selectOptions(screen.getByRole('combobox', { name: 'Sort by' }), 'Job title')
    expect(names()).toEqual(['Aisha', 'Grace', 'Ben'])
    expect(screen.getByTestId('address')).toHaveTextContent('?sort=-job_title')
  })

  it('starts from the sort in the address', () => {
    setWindowSize(...PHONE_SIZE)
    renderWithProviders(<Page />, { route: '/contacts?sort=-job_title' })
    expect(screen.getByRole('combobox', { name: 'Sort by' })).toHaveDisplayValue('Job title')
    expect(screen.getByRole('button', { name: 'Sort direction: Descending' })).toBeInTheDocument()
    expect(names()).toEqual(['Aisha', 'Grace', 'Ben'])
  })

  it("isn't there on a computer, where the headings sort", () => {
    renderWithProviders(<Page />)
    expect(screen.queryByRole('combobox', { name: 'Sort by' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Name' })).toBeInTheDocument()
  })
})
