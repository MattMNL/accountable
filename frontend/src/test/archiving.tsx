// A list of products for the tests of the table and the cards that take its place. Pressing Archive or Restore saves
// nothing: `leave` takes the product out, as the refresh after a save does.
import { act, screen } from '@testing-library/react'
import { useRef, useState } from 'react'
import { DataTable } from '../components/DataTable/DataTable'
import { TableLink } from '../components/DataTable/TableLink'
import type { ColumnSpec } from '../lib/table'
import type { Product } from '../products/types'
import { makeProduct } from './records'
import { renderWithProviders } from './render'

const COLUMNS: ColumnSpec<Product>[] = [
  {
    id: 'name',
    header: 'name',
    kind: 'text',
    value: (p) => p.name,
    cell: (p) => <TableLink to={`/products/${p.id}`}>{p.name}</TableLink>,
  },
]
const BY_NAME = { id: 'name', desc: false }

type Options = { names?: string[]; isActive?: boolean; onArchive?: (product: Product) => void }

/** Shows products by their names, and returns what takes one out of the list. */
export function showArchivable({ names = ['Analytics', 'Onboarding', 'Training'], isActive = true, onArchive = () => {} }: Options = {}) {
  let remove: (name: string) => void = () => {}
  function Products() {
    const [products, setProducts] = useState(() => names.map((name, index) => makeProduct({ id: index + 1, name, is_active: isActive })))
    const addRef = useRef<HTMLButtonElement>(null)
    remove = (name) => setProducts((current) => current.filter((product) => product.name !== name))
    return (
      <>
        <button ref={addRef} type="button">
          Add product
        </button>
        <input aria-label="Somewhere else" />
        <DataTable
          label="Products"
          kind="product"
          rows={products}
          total={names.length + 1}
          columns={COLUMNS}
          search=""
          sort={BY_NAME}
          onSortChange={() => {}}
          getRowId={(p) => String(p.id)}
          rowName={(p) => p.name}
          onEdit={() => {}}
          onArchive={onArchive}
          isArchived={(p) => !p.is_active}
          addRef={addRef}
        />
      </>
    )
  }
  renderWithProviders(<Products />)
  return { leave: (name: string) => act(() => remove(name)) }
}

export const nameLink = (name: string) => screen.getByRole('link', { name })
