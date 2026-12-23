import { Plus } from 'lucide-react'
import { useState } from 'react'
import { TableLink } from '../../components/DataTable/TableLink'
import type { Organization } from '../../api/types'
import { Button } from '../../components/Button'
import { DataTable } from '../../components/DataTable/DataTable'
import { SortBy } from '../../components/DataTable/SortBy'
import { TableHeader } from '../../components/DataTable/TableHeader'
import { EmptyState } from '../../components/EmptyState'
import layout from '../../components/Layout.module.css'
import { LoadProblem } from '../../components/LoadProblem'
import { SearchBox } from '../../components/SearchBox'
import { SkeletonRows } from '../../components/Skeleton'
import { WebsiteLink } from '../../components/WebsiteLink'
import { formatCount, formatMoney, noun } from '../../lib/format'
import { shortWebsite, websiteAddress } from '../../lib/paths'
import type { ColumnSpec, SortState } from '../../lib/table'
import { useTableParams } from '../../lib/useTableParams'
import { useDeleteRecord } from '../shared/useDeleteRecord'
import { useOrganizations } from './api'
import { OrganizationForm } from './OrganizationForm'

const COLUMNS: ColumnSpec<Organization>[] = [
  {
    id: 'name',
    header: 'Name',
    kind: 'text',
    value: (o) => o.name,
    cell: (o) => <TableLink to={`/organizations/${o.id}`}>{o.name}</TableLink>,
    wraps: true,
    width: '17%',
  },
  { id: 'industry', header: 'Industry', kind: 'text', value: (o) => o.industry, wraps: true, width: '14%' },
  {
    id: 'website',
    header: 'Website',
    kind: 'text',
    // Searched with its "www.", which people may type, and sorted by what the cell shows.
    value: (o) => (o.website ? websiteAddress(o.website) : null),
    sortBy: (o) => shortWebsite(o.website ?? ''),
    cell: (o) => (o.website ? <WebsiteLink url={o.website} /> : null),
    wraps: true,
    width: '18.2%',
  },
  { id: 'contacts', header: 'Contacts', kind: 'number', value: (o) => o.contact_count, width: '9.3%' },
  { id: 'open_deals', header: 'Open deals', kind: 'number', value: (o) => o.open_deal_count, width: '9.5%' },
  {
    id: 'open_value',
    header: 'Open value',
    kind: 'number',
    value: (o) => o.open_value,
    cell: (o) => formatMoney(o.open_value),
    width: '11.5%',
  },
  { id: 'added_by', header: 'Added by', kind: 'text', value: (o) => o.created_by_name, wraps: true, width: '11%' },
]
const COLUMN_IDS = COLUMNS.map((c) => c.id)
const DEFAULT_SORT: SortState = { id: 'name', desc: false }
const NOUN = noun('organization')
const NONE: Organization[] = []

export function OrganizationsPage() {
  const organizations = useOrganizations()
  const table = useTableParams({ columns: COLUMN_IDS, defaultSort: DEFAULT_SORT })
  const [editing, setEditing] = useState<Organization | 'new' | null>(null)
  const remove = useDeleteRecord('organization')
  const rows = organizations.data ?? NONE

  const add = (
    <Button variant="primary" icon={<Plus size={16} aria-hidden="true" />} onClick={() => setEditing('new')}>
      Add organization
    </Button>
  )

  return (
    <div className={layout.tablePage}>
      <TableHeader
        title="Organizations"
        facts={organizations.data ? formatCount(rows.length, NOUN) : undefined}
        add={add}
        search={<SearchBox label="Search organizations" value={table.search} onChange={table.setSearch} />}
        sortBy={<SortBy columns={COLUMNS} sort={table.sort} onSortChange={table.setSort} />}
      />
      {organizations.isPending ? (
        <SkeletonRows label="Loading organizations" />
      ) : organizations.isError ? (
        <LoadProblem what="organizations" error={organizations.error} />
      ) : (
        <DataTable
          label="Organizations"
          noun={NOUN}
          rows={rows}
          total={rows.length}
          columns={COLUMNS}
          search={table.search}
          sort={table.sort}
          onSortChange={table.setSort}
          getRowId={(o) => String(o.id)}
          rowName={(o) => o.name}
          onEdit={(o) => setEditing(o)}
          onDelete={(o) => remove.ask(o)}
          empty={<EmptyState message="No organizations yet.">{add}</EmptyState>}
        />
      )}
      <OrganizationForm
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        organization={editing && editing !== 'new' ? editing : undefined}
      />
      {remove.dialog}
    </div>
  )
}
