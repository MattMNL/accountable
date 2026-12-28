import { Plus } from 'lucide-react'
import { useMemo, useRef, useState, type Ref } from 'react'
import { Button } from '../components/Button'
import { DataTable } from '../components/DataTable/DataTable'
import { SortBy } from '../components/DataTable/SortBy'
import { TableHeader } from '../components/DataTable/TableHeader'
import { TableLink } from '../components/DataTable/TableLink'
import { EmptyState } from '../components/EmptyState'
import { FilterButtons } from '../components/FilterButtons'
import layout from '../components/Layout.module.css'
import { LoadProblem } from '../components/LoadProblem'
import { SearchBox } from '../components/SearchBox'
import { SkeletonRows } from '../components/Skeleton'
import { formatCount, formatPrice } from '../lib/format'
import { useText } from '../lib/language'
import type { ColumnSpec, SortState } from '../lib/table'
import { useTableParams } from '../lib/useTableParams'
import { useProducts } from './api'
import { ProductForm } from './ProductForm'
import type { Product } from './types'
import { useArchive } from './useArchive'

const COLUMNS: ColumnSpec<Product>[] = [
  {
    id: 'name',
    header: 'name',
    kind: 'text',
    value: (p) => p.name,
    cell: (p) => <TableLink to={`/products/${p.id}`}>{p.name}</TableLink>,
    wraps: true,
    width: '27%',
  },
  { id: 'description', header: 'description', kind: 'text', value: (p) => p.description, wraps: true, width: '37%' },
  {
    id: 'unit_price',
    header: 'unit_price',
    kind: 'number',
    value: (p) => p.unit_price_cents,
    cell: (p) => formatPrice(p.unit_price_cents),
    width: '14%',
  },
  { id: 'added_by', header: 'added_by', kind: 'text', value: (p) => p.created_by_name, wraps: true, width: '13%' },
]
const COLUMN_IDS = COLUMNS.map((c) => c.id)
const DEFAULT_SORT: SortState = { id: 'name', desc: false }
const NONE: Product[] = []

type ProductFilter = 'active' | 'archived'
const FILTERS: readonly ProductFilter[] = ['active', 'archived']

const isArchived = (product: Product) => !product.is_active

export function ProductsPage() {
  const t = useText()
  const products = useProducts()
  const table = useTableParams<ProductFilter>({
    columns: COLUMN_IDS,
    defaultSort: DEFAULT_SORT,
    filters: FILTERS,
    defaultFilter: 'active',
  })
  const [editing, setEditing] = useState<Product | 'new' | null>(null)
  const archive = useArchive()
  const addRef = useRef<HTMLButtonElement>(null)
  const all = products.data ?? NONE
  const byFilter = useMemo(() => ({ active: all.filter((p) => p.is_active), archived: all.filter(isArchived) }), [all])
  const add = () => setEditing('new')

  return (
    <div className={layout.tablePage}>
      <TableHeader
        title={t('pages.products')}
        facts={products.data ? formatCount(all.length, 'product') : undefined}
        add={<AddButton ref={addRef} onClick={add} />}
        search={<SearchBox label={t('tables.search.product')} value={table.search} onChange={table.setSearch} />}
        filter={
          <FilterButtons
            label={t('tables.filterByStatus')}
            name={t('fields.status')}
            options={FILTERS.map((id) => ({ id, label: t(`tables.${id}`), count: byFilter[id].length }))}
            value={table.filter}
            onChange={table.setFilter}
          />
        }
        sortBy={<SortBy columns={COLUMNS} sort={table.sort} onSortChange={table.setSort} />}
      />
      {products.isPending ? (
        <SkeletonRows columns={4} label={t('loading.products')} />
      ) : products.isError ? (
        <LoadProblem what="products" error={products.error} />
      ) : (
        <DataTable
          label={t('pages.products')}
          kind="product"
          rows={byFilter[table.filter]}
          total={all.length}
          columns={COLUMNS}
          search={table.search}
          sort={table.sort}
          onSortChange={table.setSort}
          getRowId={(p) => String(p.id)}
          rowName={(p) => p.name}
          onEdit={(p) => setEditing(p)}
          onArchive={(p) => void archive(p)}
          isArchived={isArchived}
          addRef={addRef}
          empty={
            <EmptyState message={t('tables.none.product')}>
              <AddButton onClick={add} />
            </EmptyState>
          }
        />
      )}
      <ProductForm
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        product={editing && editing !== 'new' ? editing : undefined}
      />
    </div>
  )
}

function AddButton({ ref, onClick }: { ref?: Ref<HTMLButtonElement>; onClick: () => void }) {
  const t = useText()
  return (
    <Button ref={ref} variant="primary" icon={<Plus size={16} aria-hidden="true" />} onClick={onClick}>
      {t('actions.addProduct')}
    </Button>
  )
}
