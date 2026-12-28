import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import type { Contact } from '../../crm/api/types'
import { StatusPill } from '../../crm/components/RecordPills'
import { statusName } from '../../crm/lib/meta'
import type { ColumnSpec, SortState } from '../../lib/table'
import { nameLink, showArchivable } from '../../test/archiving'
import { chooseLanguage } from '../../test/language'
import { giveElementsHeight } from '../../test/layout'
import { makeContact } from '../../test/records'
import { renderWithProviders } from '../../test/render'
import { DataTable } from './DataTable'
import { TableLink } from './TableLink'

const COLUMNS: ColumnSpec<Contact>[] = [
  { id: 'name', header: 'name', kind: 'text', value: (c) => c.name },
  { id: 'email', header: 'email', kind: 'text', value: (c) => c.email },
  { id: 'id', header: 'value', kind: 'number', value: (c) => c.id },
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
      kind="contact"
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
    expect(screen.getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['Name', 'Email', 'Value', 'Actions'])
    expect(names()).toEqual(['Aisha Rahman', 'Ben Carter', 'Grace Liu'])
    expect(screen.getByRole('columnheader', { name: /Name/ })).toHaveAttribute('aria-sort', 'ascending')
  })

  it('sorts by a heading, and reverses on a second click, setting aria-sort', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Table />)
    await user.click(screen.getByRole('button', { name: 'Value' }))
    expect(names()).toEqual(['Ben Carter', 'Grace Liu', 'Aisha Rahman'])
    expect(screen.getByRole('columnheader', { name: /Value/ })).toHaveAttribute('aria-sort', 'ascending')
    expect(screen.getByRole('columnheader', { name: /Name/ })).not.toHaveAttribute('aria-sort')

    await user.click(screen.getByRole('button', { name: 'Value' }))
    expect(names()).toEqual(['Aisha Rahman', 'Grace Liu', 'Ben Carter'])
    expect(screen.getByRole('columnheader', { name: /Value/ })).toHaveAttribute('aria-sort', 'descending')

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

  it('gives the whole text in a tooltip only when some of it is cut off, by keyboard and by pointer', async () => {
    const columns: ColumnSpec<Contact>[] = [
      {
        id: 'name',
        header: 'name',
        kind: 'text',
        value: (c) => c.name,
        cell: (c) => <TableLink to={`/contacts/${c.id}`}>{c.name}</TableLink>,
        wraps: true,
      },
      { id: 'email', header: 'email', kind: 'text', value: (c) => c.email, wraps: true },
    ]
    // jsdom lays nothing out: Grace's texts are taller than their boxes, and the others fit.
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(function (this: HTMLElement) {
      return /grace/i.test(this.textContent ?? '') ? 900 : 600
    })
    const user = userEvent.setup()
    renderWithProviders(<PlainTable rows={CONTACTS} columns={columns} />)

    screen.getByRole('link', { name: 'Aisha Rahman' }).focus()
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    screen.getByRole('link', { name: 'Grace Liu' }).focus()
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Grace Liu')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument())

    await user.hover(screen.getByText('grace@halcyon.example'))
    expect(await screen.findByRole('tooltip', {}, { timeout: 2000 })).toHaveTextContent('grace@halcyon.example')
  })

  it("hides a row button's tooltip with Escape, and when the table scrolls", async () => {
    const user = userEvent.setup()
    renderWithProviders(<Table />)
    screen.getByRole('button', { name: 'Edit Aisha Rahman' }).focus()
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Edit')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument())

    await user.tab()
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Delete')
    fireEvent.scroll(screen.getByRole('table', { name: 'Contacts' }).parentElement!)
    await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument())
  })
})

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>
}

/** A table of contacts with only what a test gives it. */
function PlainTable({
  rows,
  total = rows.length,
  columns = COLUMNS,
  empty,
  onDelete,
}: {
  rows: Contact[]
  total?: number
  columns?: ColumnSpec<Contact>[]
  empty?: ReactNode
  onDelete?: (c: Contact) => void
}) {
  return (
    <DataTable
      label="Contacts"
      kind="contact"
      rows={rows}
      total={total}
      columns={columns}
      search=""
      sort={{ id: 'name', desc: false }}
      onSortChange={() => {}}
      getRowId={(c) => String(c.id)}
      rowName={(c) => c.name}
      onDelete={onDelete}
      empty={empty}
    />
  )
}

describe('DataTable, with what a page chooses', () => {
  giveElementsHeight()

  it('says there are none yet when there are no rows at all, or shows what the page gives it', () => {
    const { rerender } = renderWithProviders(<PlainTable rows={[]} />)
    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.getByText('No contacts yet.')).toBeInTheDocument()
    rerender(<PlainTable rows={[]} empty={<button type="button">Add contact</button>} />)
    expect(screen.getByRole('button', { name: 'Add contact' })).toBeInTheDocument()
  })

  it('says when a filter leaves nothing to show', () => {
    renderWithProviders(<PlainTable rows={[]} total={3} />)
    expect(screen.getByText('No contacts match this filter.')).toBeInTheDocument()
  })

  it('has no actions column without Edit and Delete, and only the buttons it is given', () => {
    const { rerender } = renderWithProviders(<PlainTable rows={CONTACTS} />)
    expect(screen.getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['Name', 'Email', 'Value'])
    expect(screen.queryByRole('button', { name: /^(Edit|Delete) / })).toBeNull()
    rerender(<PlainTable rows={CONTACTS} onDelete={() => {}} />)
    expect(screen.getByRole('button', { name: 'Delete Grace Liu' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit Grace Liu' })).toBeNull()
  })

  it('draws a cell the page draws itself, leaves an empty value blank, and sends a link in a cell to the router', async () => {
    const columns: ColumnSpec<Contact>[] = [
      {
        id: 'name',
        header: 'name',
        kind: 'text',
        value: (c) => c.name,
        cell: (c) => <TableLink to={`/contacts/${c.id}`}>{c.name}</TableLink>,
      },
      { id: 'email', header: 'email', kind: 'text', value: (c) => c.email, width: '240px' },
    ]
    renderWithProviders(
      <>
        <Where />
        <PlainTable rows={CONTACTS} columns={columns} />
      </>,
      { route: '/contacts' },
    )
    const aisha = screen.getByRole('row', { name: /Aisha Rahman/ })
    expect(within(aisha).getAllByRole('cell')[1]).toHaveTextContent(/^$/)
    await userEvent.setup().click(screen.getByRole('link', { name: 'Grace Liu' }))
    expect(screen.getByTestId('where')).toHaveTextContent('/contacts/2')
  })

  it('gives a column its own width in a language that needs it, and the usual one in the others', () => {
    const columns: ColumnSpec<Contact>[] = [
      { id: 'name', header: 'name', kind: 'text', value: (c) => c.name, width: '60%' },
      { id: 'added_by', header: 'added_by', kind: 'text', value: (c) => c.created_by_name, width: '30%', widthIn: { nl: '40%' } },
    ]
    const { container } = renderWithProviders(<PlainTable rows={CONTACTS} columns={columns} />)
    const widths = () => [...container.querySelectorAll('col')].map((column) => column.style.width)
    expect(widths()).toEqual(['60%', '30%'])
    chooseLanguage('nl')
    expect(widths()).toEqual(['60%', '40%'])
    chooseLanguage('es')
    expect(widths()).toEqual(['60%', '30%'])
  })

  it('changes language as it is: its headings, its rows, and what the search and the sort find (LANG-2)', async () => {
    const columns: ColumnSpec<Contact>[] = [
      { id: 'name', header: 'name', kind: 'text', value: (c) => c.name },
      { id: 'status', header: 'status', kind: 'text', value: (c) => statusName(c.status), cell: (c) => <StatusPill status={c.status} /> },
    ]
    const rows = [
      makeContact({ id: 1, first_name: 'Ana', status: 'customer' }),
      makeContact({ id: 2, first_name: 'Ben', status: 'lead' }),
      makeContact({ id: 3, first_name: 'Cas', status: 'qualified' }),
    ]
    function Contacts({ search }: { search: string }) {
      return (
        <DataTable
          label="Contacts"
          kind="contact"
          rows={rows}
          total={rows.length}
          columns={columns}
          search={search}
          sort={{ id: 'status', desc: false }}
          onSortChange={() => {}}
          getRowId={(c) => String(c.id)}
          rowName={(c) => c.name}
          onEdit={() => {}}
        />
      )
    }
    const { rerender } = renderWithProviders(<Contacts search="" />)
    // Customer, Lead, Qualified.
    expect(names()).toEqual(['Ana Liu', 'Ben Liu', 'Cas Liu'])
    chooseLanguage('nl')
    expect(screen.getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['Naam', 'Status', 'Acties'])
    // Gekwalificeerd, Klant, Lead.
    expect(names()).toEqual(['Cas Liu', 'Ana Liu', 'Ben Liu'])
    expect(screen.getByRole('row', { name: /Ana Liu/ })).toHaveTextContent('Klant')
    expect(screen.getByRole('button', { name: 'Ana Liu bewerken' })).toBeInTheDocument()
    expect(screen.getByText('3 van 3 contacten')).toBeInTheDocument()

    rerender(<Contacts search="klant" />)
    expect(names()).toEqual(['Ana Liu'])
    chooseLanguage('es')
    expect(screen.getByText('Ningún contacto coincide con «klant».')).toBeInTheDocument()
    rerender(<Contacts search="cliente" />)
    expect(names()).toEqual(['Ana Liu'])
    expect(screen.getByText('1 de 3 contactos')).toBeInTheDocument()
  })
})

describe('a table of records that are archived', () => {
  giveElementsHeight()

  it('has Archive in place of Delete, and Restore on an archived product (PROD-5)', async () => {
    const user = userEvent.setup()
    const onArchive = vi.fn()
    showArchivable({ onArchive })
    expect(screen.queryByRole('button', { name: /^Delete / })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Restore / })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Archive Onboarding' }))
    expect(onArchive).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ name: 'Onboarding', is_active: true }))
    cleanup()

    showArchivable({ isActive: false, onArchive })
    expect(screen.queryByRole('button', { name: /^Archive / })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Restore Training' }))
    expect(onArchive).toHaveBeenLastCalledWith(expect.objectContaining({ name: 'Training', is_active: false }))
  })

  it("moves the focus to the next product's name once one has left, so a second press archives no other", async () => {
    const user = userEvent.setup()
    const { leave } = showArchivable()
    const button = screen.getByRole('button', { name: 'Archive Onboarding' })
    button.focus()
    await user.keyboard('{Enter}')
    // It stays on the button until the product has gone, and then that button is the next product's.
    expect(button).toHaveFocus()
    leave('Onboarding')
    expect(button).toHaveAccessibleName('Archive Training')
    expect(nameLink('Training')).toHaveFocus()
  })

  it('moves the focus to the product before after the last one, and to the Add button when none is left', async () => {
    const user = userEvent.setup()
    const { leave } = showArchivable({ names: ['Analytics', 'Training'] })
    await user.click(screen.getByRole('button', { name: 'Archive Training' }))
    leave('Training')
    expect(nameLink('Analytics')).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Archive Analytics' }))
    leave('Analytics')
    expect(screen.getByRole('button', { name: 'Add product' })).toHaveFocus()
  })

  it('leaves the focus alone when it has moved elsewhere, and when a product leaves by itself', async () => {
    const user = userEvent.setup()
    const { leave } = showArchivable()
    const elsewhere = screen.getByRole('textbox', { name: 'Somewhere else' })
    await user.click(screen.getByRole('button', { name: 'Archive Analytics' }))
    await user.click(elsewhere)
    leave('Analytics')
    expect(elsewhere).toHaveFocus()
    // Another person archived this one.
    screen.getByRole('button', { name: 'Edit Training' }).focus()
    leave('Onboarding')
    expect(document.activeElement).not.toBe(nameLink('Training'))
  })

  it('follows the product pressed last to its own place, when one above it leaves first', async () => {
    const user = userEvent.setup()
    const { leave } = showArchivable({ names: ['Analytics', 'Onboarding', 'Support', 'Training'] })
    await user.click(screen.getByRole('button', { name: 'Archive Analytics' }))
    await user.click(screen.getByRole('button', { name: 'Archive Onboarding' }))
    leave('Analytics')
    leave('Onboarding')
    expect(nameLink('Support')).toHaveFocus()
  })

  it('names its button in a tooltip', async () => {
    showArchivable()
    screen.getByRole('button', { name: 'Archive Training' }).focus()
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Archive')
  })
})
