import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { Contact } from '../../api/types'
import { noun } from '../../lib/format'
import type { ColumnSpec, SortState } from '../../lib/table'
import { giveElementsHeight } from '../../test/layout'
import { makeContact } from '../../test/records'
import { renderWithProviders } from '../../test/render'
import { DataTable } from './DataTable'

const COLUMNS: ColumnSpec<Contact>[] = [
  { id: 'name', header: 'Name', kind: 'text', value: (c) => c.name },
  { id: 'email', header: 'Email', kind: 'text', value: (c) => c.email },
  { id: 'id', header: 'Number', kind: 'number', value: (c) => c.id },
]

const CONTACTS = [
  makeContact({ id: 2, first_name: 'Grace', last_name: 'Liu', email: 'grace@halcyon.example' }),
  makeContact({ id: 3, first_name: 'Aisha', last_name: 'Rahman', email: null }),
  makeContact({ id: 1, first_name: 'Ben', last_name: 'Carter', email: 'ben@atlas.example' }),
]

function Table({
  rows = CONTACTS,
  search = '',
  onEdit = () => {},
  onDelete = () => {},
}: {
  rows?: Contact[]
  search?: string
  onEdit?: (c: Contact) => void
  onDelete?: (c: Contact) => void
}) {
  const [sort, setSort] = useState<SortState>({ id: 'name', desc: false })
  return (
    <DataTable
      label="Contacts"
      noun={noun('contact')}
      rows={rows}
      total={CONTACTS.length}
      columns={COLUMNS}
      search={search}
      sort={sort}
      onSortChange={setSort}
      getRowId={(c) => String(c.id)}
      rowName={(c) => c.name}
      onEdit={onEdit}
      onDelete={onDelete}
    />
  )
}

function names(): string[] {
  const table = screen.getByRole('table', { name: 'Contacts' })
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0]?.textContent ?? '')
}

describe('DataTable', () => {
  giveElementsHeight()

  it('is a real table, sorted by its first sort at first', () => {
    renderWithProviders(<Table />)
    expect(screen.getByRole('table', { name: 'Contacts' })).toBeInTheDocument()
    expect(screen.getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['Name', 'Email', 'Number', 'Actions'])
    expect(names()).toEqual(['Aisha Rahman', 'Ben Carter', 'Grace Liu'])
    expect(screen.getByRole('columnheader', { name: /Name/ })).toHaveAttribute('aria-sort', 'ascending')
  })

  it('sorts by a heading, and reverses on a second click, setting aria-sort', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Table />)
    await user.click(screen.getByRole('button', { name: 'Number' }))
    expect(names()).toEqual(['Ben Carter', 'Grace Liu', 'Aisha Rahman'])
    expect(screen.getByRole('columnheader', { name: /Number/ })).toHaveAttribute('aria-sort', 'ascending')
    expect(screen.getByRole('columnheader', { name: /Name/ })).not.toHaveAttribute('aria-sort')

    await user.click(screen.getByRole('button', { name: 'Number' }))
    expect(names()).toEqual(['Aisha Rahman', 'Grace Liu', 'Ben Carter'])
    expect(screen.getByRole('columnheader', { name: /Number/ })).toHaveAttribute('aria-sort', 'descending')

    await user.click(screen.getByRole('button', { name: 'Email' }))
    expect(names()).toEqual(['Ben Carter', 'Grace Liu', 'Aisha Rahman'])
    await user.click(screen.getByRole('button', { name: 'Email' }))
    // An empty email stays last both ways.
    expect(names()).toEqual(['Grace Liu', 'Ben Carter', 'Aisha Rahman'])
  })

  it('says how many rows it shows out of how many', () => {
    const { rerender } = renderWithProviders(<Table />)
    expect(screen.getByText('Showing 3 of 3 contacts')).toBeInTheDocument()
    rerender(<Table search="GRACE" />)
    expect(screen.getByText('Showing 1 of 3 contacts')).toBeInTheDocument()
  })

  it('says when nothing matches the search', () => {
    renderWithProviders(<Table search="smith" />)
    expect(screen.getByText('No contacts match "smith".')).toBeInTheDocument()
    expect(screen.getByText('Showing 0 of 3 contacts')).toBeInTheDocument()
  })

  it('gives Edit and Delete a name on every row', async () => {
    const user = userEvent.setup()
    const onEdit = vi.fn()
    const onDelete = vi.fn()
    renderWithProviders(<Table onEdit={onEdit} onDelete={onDelete} />)
    await user.click(screen.getByRole('button', { name: 'Edit Grace Liu' }))
    expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ id: 2 }))
    await user.click(screen.getByRole('button', { name: 'Delete Ben Carter' }))
    expect(onDelete).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }))
    expect(screen.getAllByRole('button', { name: /^Edit / })).toHaveLength(3)
    expect(screen.getAllByRole('button', { name: /^Delete / })).toHaveLength(3)
  })

  it('gives the row buttons a tooltip: at once from the keyboard, after a pause for the pointer', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Table />)
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

    screen.getByRole('button', { name: 'Edit Aisha Rahman' }).focus()
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Edit')
    await user.tab()
    expect(screen.getByRole('button', { name: 'Delete Aisha Rahman' })).toHaveFocus()
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Delete')
    await user.tab()
    await waitFor(() => expect(screen.queryByRole('tooltip')).not.toHaveTextContent('Delete'))

    // A click doesn't leave a keyboard tooltip behind; resting the pointer shows one.
    await user.click(document.body)
    await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument())
    await user.hover(screen.getByRole('button', { name: 'Delete Grace Liu' }))
    expect(await screen.findByRole('tooltip', {}, { timeout: 2000 })).toHaveTextContent('Delete')
    await user.unhover(screen.getByRole('button', { name: 'Delete Grace Liu' }))
    await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument())
  })
})
