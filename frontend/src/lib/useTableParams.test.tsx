import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router'
import { describe, expect, it } from 'vitest'
import type { SortState } from './table'
import { useTableParams } from './useTableParams'

const COLUMNS = ['name', 'value']
const DEFAULT_SORT: SortState = { id: 'name', desc: false }
const FILTERS = ['open', 'won', 'lost'] as const

/** A deals table's controls, and the address they keep. */
function Deals() {
  const table = useTableParams({ columns: COLUMNS, defaultSort: DEFAULT_SORT, filters: FILTERS, defaultFilter: 'open' })
  return (
    <>
      <label>
        Search deals
        <input value={table.search} onChange={(event) => table.setSearch(event.target.value)} />
      </label>
      <p>
        Sorted by {table.sort.id} {table.sort.desc ? 'descending' : 'ascending'}, showing {table.filter}
      </p>
      <button type="button" onClick={() => table.setSort({ id: 'value', desc: true })}>
        Largest first
      </button>
      <button type="button" onClick={() => table.setSort(DEFAULT_SORT)}>
        By name
      </button>
      <button type="button" onClick={() => table.setFilter('won')}>
        Won
      </button>
      <button type="button" onClick={() => table.setFilter('open')}>
        Open
      </button>
      <p data-testid="address">{useLocation().search}</p>
    </>
  )
}

/** A table without filters. */
function Contacts() {
  const table = useTableParams({ columns: COLUMNS, defaultSort: DEFAULT_SORT })
  return <p>Showing {table.filter ?? 'everyone'}</p>
}

function renderAt(path: string, element = <Deals />) {
  const router = createMemoryRouter([{ path: '/deals', element }], { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

function address(): string {
  return screen.getByTestId('address').textContent ?? ''
}

describe('useTableParams', () => {
  it("reads a table's search, sort and filter from the address (Decision 11)", () => {
    renderAt('/deals?q=harbour&sort=-value&filter=lost')
    expect(screen.getByRole('textbox', { name: 'Search deals' })).toHaveValue('harbour')
    expect(screen.getByText('Sorted by value descending, showing lost')).toBeInTheDocument()
  })

  it('falls back to the usual sort and filter for an address it does not know', () => {
    renderAt('/deals?sort=colour&filter=archived')
    expect(screen.getByText('Sorted by name ascending, showing open')).toBeInTheDocument()
  })

  it('keeps each change in the address, and leaves out what is usual', async () => {
    const user = userEvent.setup()
    const router = renderAt('/deals')
    await user.type(screen.getByRole('textbox', { name: 'Search deals' }), 'pilot')
    expect(screen.getByRole('textbox', { name: 'Search deals' })).toHaveValue('pilot')
    await user.click(screen.getByRole('button', { name: 'Largest first' }))
    await user.click(screen.getByRole('button', { name: 'Won' }))
    expect(address()).toBe('?q=pilot&sort=-value&filter=won')
    expect(screen.getByText('Sorted by value descending, showing won')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'By name' }))
    await user.click(screen.getByRole('button', { name: 'Open' }))
    await user.clear(screen.getByRole('textbox', { name: 'Search deals' }))
    expect(address()).toBe('')
    // Each change replaces the address, so Back leaves the table rather than undoing a key.
    expect(router.state.historyAction).toBe('REPLACE')
  })

  it('follows the address when it changes for another reason, such as Back', async () => {
    const router = renderAt('/deals?q=pilot')
    await act(() => router.navigate('/deals?q=harbour&filter=won'))
    expect(screen.getByRole('textbox', { name: 'Search deals' })).toHaveValue('harbour')
    expect(screen.getByText('Sorted by name ascending, showing won')).toBeInTheDocument()
  })

  /** Clears the search and picks a filter before the address has caught up with the first of them. */
  function clearSearchAndPickWon() {
    act(() => {
      fireEvent.change(screen.getByRole('textbox', { name: 'Search deals' }), { target: { value: '' } })
      fireEvent.click(screen.getByRole('button', { name: 'Won' }))
    })
  }

  it('keeps both of two changes made before the address catches up (Decision 11)', () => {
    renderAt('/deals?q=pilot&sort=-value')
    clearSearchAndPickWon()
    expect(screen.getByRole('textbox', { name: 'Search deals' })).toHaveValue('')
    expect(screen.getByText('Sorted by value descending, showing won')).toBeInTheDocument()
    expect(address()).toBe('?sort=-value&filter=won')
  })

  it('follows a link to an address that a quick second change had skipped', async () => {
    const router = renderAt('/deals?q=pilot')
    clearSearchAndPickWon()
    await act(() => router.navigate('/deals'))
    expect(screen.getByText('Sorted by name ascending, showing open')).toBeInTheDocument()
  })

  it('has no filter for a table that has none', () => {
    renderAt('/deals?filter=won', <Contacts />)
    expect(screen.getByText('Showing everyone')).toBeInTheDocument()
  })
})
