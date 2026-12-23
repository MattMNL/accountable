import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { TableLink } from '../../components/DataTable/TableLink'
import type { Contact } from '../../api/types'
import { Button } from '../../components/Button'
import { DataTable } from '../../components/DataTable/DataTable'
import { SortBy } from '../../components/DataTable/SortBy'
import { TableHeader } from '../../components/DataTable/TableHeader'
import { EmptyState } from '../../components/EmptyState'
import { FilterButtons } from '../../components/FilterButtons'
import layout from '../../components/Layout.module.css'
import { LoadProblem } from '../../components/LoadProblem'
import { StatusPill } from '../../components/Pill'
import { SearchBox } from '../../components/SearchBox'
import { SkeletonRows } from '../../components/Skeleton'
import { formatCount, noun } from '../../lib/format'
import { STATUSES } from '../../lib/meta'
import { matchesStatus, STATUS_FILTERS, statusFilterOptions, type ColumnSpec, type SortState, type StatusFilter } from '../../lib/table'
import { useTableParams } from '../../lib/useTableParams'
import { useDeleteRecord } from '../shared/useDeleteRecord'
import { useContacts } from './api'
import { ContactForm } from './ContactForm'

const STATUS_ORDER = STATUSES.map((s) => s.id)

const COLUMNS: ColumnSpec<Contact>[] = [
  {
    id: 'name',
    header: 'Name',
    kind: 'text',
    value: (c) => c.name,
    cell: (c) => <TableLink to={`/contacts/${c.id}`}>{c.name}</TableLink>,
    wraps: true,
    width: '12.5%',
  },
  {
    id: 'organization',
    header: 'Organization',
    kind: 'text',
    value: (c) => c.organization_name,
    cell: (c) => (c.organization_id ? <TableLink to={`/organizations/${c.organization_id}`}>{c.organization_name}</TableLink> : null),
    wraps: true,
    width: '13%',
  },
  { id: 'job_title', header: 'Job title', kind: 'text', value: (c) => c.job_title, wraps: true, width: '14.3%' },
  { id: 'email', header: 'Email', kind: 'text', value: (c) => c.email, wraps: true, width: '19.5%' },
  { id: 'phone', header: 'Phone', kind: 'text', value: (c) => c.phone, width: '10.5%', wraps: true },
  {
    id: 'status',
    header: 'Status',
    kind: 'text',
    value: (c) => STATUSES.find((s) => s.id === c.status)?.name,
    sortBy: (c) => STATUS_ORDER.indexOf(c.status),
    cell: (c) => <StatusPill status={c.status} />,
    width: '10%',
  },
  { id: 'added_by', header: 'Added by', kind: 'text', value: (c) => c.created_by_name, wraps: true, width: '10.7%' },
]
const COLUMN_IDS = COLUMNS.map((c) => c.id)
const DEFAULT_SORT: SortState = { id: 'name', desc: false }
const NOUN = noun('contact')
const NONE: Contact[] = []

export function ContactsPage() {
  const contacts = useContacts()
  const table = useTableParams<StatusFilter>({
    columns: COLUMN_IDS,
    defaultSort: DEFAULT_SORT,
    filters: STATUS_FILTERS,
    defaultFilter: 'all',
  })
  const [editing, setEditing] = useState<Contact | 'new' | null>(null)
  const remove = useDeleteRecord('contact')
  const all = contacts.data ?? NONE
  const rows = useMemo(() => (table.filter === 'all' ? all : all.filter((c) => matchesStatus(c, table.filter))), [all, table.filter])
  const options = useMemo(() => statusFilterOptions(all), [all])

  const add = (
    <Button variant="primary" icon={<Plus size={16} aria-hidden="true" />} onClick={() => setEditing('new')}>
      Add contact
    </Button>
  )

  return (
    <div className={layout.tablePage}>
      <TableHeader
        title="Contacts"
        facts={contacts.data ? formatCount(all.length, NOUN) : undefined}
        add={add}
        search={<SearchBox label="Search contacts" value={table.search} onChange={table.setSearch} />}
        filter={<FilterButtons label="Filter by status" name="Status" options={options} value={table.filter} onChange={table.setFilter} />}
        sortBy={<SortBy columns={COLUMNS} sort={table.sort} onSortChange={table.setSort} />}
      />
      {contacts.isPending ? (
        <SkeletonRows columns={6} label="Loading contacts" />
      ) : contacts.isError ? (
        <LoadProblem what="contacts" error={contacts.error} />
      ) : (
        <DataTable
          label="Contacts"
          noun={NOUN}
          rows={rows}
          total={all.length}
          columns={COLUMNS}
          search={table.search}
          sort={table.sort}
          onSortChange={table.setSort}
          getRowId={(c) => String(c.id)}
          rowName={(c) => c.name}
          onEdit={(c) => setEditing(c)}
          onDelete={(c) => remove.ask(c)}
          empty={<EmptyState message="No contacts yet.">{add}</EmptyState>}
        />
      )}
      <ContactForm
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        contact={editing && editing !== 'new' ? editing : undefined}
      />
      {remove.dialog}
    </div>
  )
}
