import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { useLocation } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import type { Contact } from '../../crm/api/types'
import { StatusPill } from '../../crm/components/RecordPills'
import type { ColumnSpec, SortState } from '../../lib/table'
import { chooseLanguage } from '../../test/language'
import { giveElementsHeight } from '../../test/layout'
import { makeContact } from '../../test/records'
import { renderWithProviders } from '../../test/render'
import { DESKTOP_SIZE, PHONE_SIZE, setWindowSize, TABLET_SIZE } from '../../test/screen'
import { DataTable } from './DataTable'
import { TableLink } from './TableLink'

const COLUMNS: ColumnSpec<Contact>[] = [
  {
    id: 'name',
    header: 'name',
    kind: 'text',
    value: (c) => c.name,
    cell: (c) => <TableLink to={`/contacts/${c.id}`}>{c.name}</TableLink>,
  },
  { id: 'email', header: 'email', kind: 'text', value: (c) => c.email },
  { id: 'status', header: 'status', kind: 'text', value: (c) => c.status, cell: (c) => <StatusPill status={c.status} /> },
  { id: 'deals', header: 'open_deals', kind: 'number', value: () => 0 },
]

const CONTACTS = [
  makeContact({ id: 2, first_name: 'Grace', last_name: 'Liu', email: 'grace@halcyon.example' }),
  makeContact({ id: 3, first_name: 'Aisha', last_name: 'Rahman', email: null, status: 'customer' }),
  makeContact({ id: 1, first_name: 'Ben', last_name: 'Carter', email: 'ben@atlas.example' }),
]

const NONE = () => {}

type Options = { rows?: Contact[]; search?: string; onEdit?: (c: Contact) => void; onDelete?: (c: Contact) => void }

function Contacts({ rows = CONTACTS, search = '', onEdit = NONE, onDelete = NONE }: Options) {
  const [sort, setSort] = useState<SortState>({ id: 'name', desc: false })
  return (
    <>
      <p data-testid="where">{useLocation().pathname}</p>
      <DataTable
        label="Contacts"
        kind="contact"
        rows={rows}
        total={rows.length}
        columns={COLUMNS}
        search={search}
        sort={sort}
        onSortChange={setSort}
        getRowId={(c) => String(c.id)}
        rowName={(c) => c.name}
        onEdit={onEdit}
        onDelete={onDelete}
      />
    </>
  )
}

function cards(): HTMLElement[] {
  return within(screen.getByRole('list', { name: 'Contacts' })).getAllByRole('listitem')
}

function names() {
  return cards().map((card) => within(card).getByRole('heading', { level: 2 }).textContent)
}

/** A card's fields: each label with its value. */
function fields(card: HTMLElement) {
  const labels = within(card).getAllByRole('term')
  const values = within(card).getAllByRole('definition')
  return labels.map((label, index) => [label.textContent, values[index]?.textContent])
}

describe('the cards that take the place of a table', () => {
  giveElementsHeight()

  it.each([
    ['a phone', PHONE_SIZE],
    ['a tablet', TABLET_SIZE],
  ])('are a list on %s, in the order of the table, each saying its place', (_name, [width, height]) => {
    setWindowSize(width, height)
    renderWithProviders(<Contacts />)
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(names()).toEqual(['Aisha Rahman', 'Ben Carter', 'Grace Liu'])
    expect(cards().map((card) => [card.getAttribute('aria-posinset'), card.getAttribute('aria-setsize')])).toEqual([
      ['1', '3'],
      ['2', '3'],
      ['3', '3'],
    ])
    expect(screen.getByText('Showing 3 of 3 contacts')).toBeInTheDocument()
  })

  it('give each field its label, and leave out a field with nothing in it, but not a zero', () => {
    setWindowSize(...PHONE_SIZE)
    renderWithProviders(<Contacts />)
    const [aisha, ben] = cards()
    expect(fields(ben!)).toEqual([
      ['Email', 'ben@atlas.example'],
      ['Status', 'Lead'],
      ['Open deals', '0'],
    ])
    expect(fields(aisha!)).toEqual([
      ['Status', 'Customer'],
      ['Open deals', '0'],
    ])
  })

  it('have Edit and Delete in words, each naming its record', async () => {
    setWindowSize(...PHONE_SIZE)
    const user = userEvent.setup()
    const onEdit = vi.fn()
    const onDelete = vi.fn()
    renderWithProviders(<Contacts onEdit={onEdit} onDelete={onDelete} />)
    expect(screen.getByRole('button', { name: 'Edit Grace Liu' })).toHaveTextContent(/^Edit$/)
    await user.click(screen.getByRole('button', { name: 'Edit Grace Liu' }))
    expect(onEdit).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ id: 2 }))
    expect(screen.getByRole('button', { name: 'Delete Ben Carter' })).toHaveTextContent(/^Delete$/)
    await user.click(screen.getByRole('button', { name: 'Delete Ben Carter' }))
    expect(onDelete).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ id: 1 }))
  })

  it("open a record's page from its name", async () => {
    setWindowSize(...PHONE_SIZE)
    renderWithProviders(<Contacts />)
    await userEvent.setup().click(screen.getByRole('link', { name: 'Grace Liu' }))
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/contacts/2'))
  })

  it('show only what the search leaves, and say when that is nothing', () => {
    setWindowSize(...PHONE_SIZE)
    const { rerender } = renderWithProviders(<Contacts search="GRACE" />)
    expect(names()).toEqual(['Grace Liu'])
    expect(screen.getByText('Showing 1 of 3 contacts')).toBeInTheDocument()
    rerender(<Contacts search="smith" />)
    expect(screen.queryByRole('list', { name: 'Contacts' })).not.toBeInTheDocument()
    expect(screen.getByText('No contacts match "smith".')).toBeInTheDocument()
  })

  it('draw only the cards in view of a long list', () => {
    setWindowSize(...PHONE_SIZE)
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(300)
    const many = Array.from({ length: 500 }, (_, i) => makeContact({ id: i + 1, first_name: `Contact ${i + 1}`, last_name: null }))
    renderWithProviders(<Contacts rows={many} />)
    expect(cards().length).toBeGreaterThan(0)
    expect(cards().length).toBeLessThan(30)
    expect(cards()[0]).toHaveAttribute('aria-setsize', '500')
  })

  it('give way to the table when the window gets as wide as a computer, with the same sort and search', () => {
    const resize = setWindowSize(...TABLET_SIZE)
    renderWithProviders(<Contacts search="a" />)
    const before = names()
    resize(...DESKTOP_SIZE)
    const rows = within(screen.getByRole('table', { name: 'Contacts' }))
      .getAllByRole('row')
      .slice(1)
    expect(rows.map((row) => within(row).getAllByRole('cell')[0]?.textContent)).toEqual(before)
    expect(screen.queryByRole('list', { name: 'Contacts' })).not.toBeInTheDocument()
  })

  it('change language as they are, the labels and the values', () => {
    setWindowSize(...PHONE_SIZE)
    renderWithProviders(<Contacts />)
    chooseLanguage('es')
    expect(fields(cards()[0]!)).toEqual([
      ['Estado', 'Cliente'],
      ['Negocios abiertos', '0'],
    ])
    expect(screen.getByRole('button', { name: 'Editar Aisha Rahman' })).toHaveTextContent(/^Editar$/)
  })
})
