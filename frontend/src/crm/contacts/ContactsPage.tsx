import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button } from '../../components/Button'
import { DataTable } from '../../components/DataTable/DataTable'
import { SortBy } from '../../components/DataTable/SortBy'
import { TableHeader } from '../../components/DataTable/TableHeader'
import { TableLink } from '../../components/DataTable/TableLink'
import { EmptyState } from '../../components/EmptyState'
import { FilterButtons } from '../../components/FilterButtons'
import layout from '../../components/Layout.module.css'
import { LoadProblem } from '../../components/LoadProblem'
import { SearchBox } from '../../components/SearchBox'
import { SkeletonRows } from '../../components/Skeleton'
import { formatCount } from '../../lib/format'
import { useText } from '../../lib/language'
import { type ColumnSpec, type SortState } from '../../lib/table'
import { useTableParams } from '../../lib/useTableParams'
import type { Contact } from '../api/types'
import { StatusPill } from '../components/RecordPills'
import { matchesStatus, STATUS_FILTERS, statusFilterOptions, type StatusFilter } from '../lib/filters'
import { STATUSES, statusName } from '../lib/meta'
import { useDeleteRecord } from '../lib/useDeleteRecord'
import { useContacts } from './api'
import { ContactForm } from './ContactForm'

const COLUMNS: ColumnSpec<Contact>[] = [
  {
    id: 'name',
    header: 'name',
    kind: 'text',
    value: (c) => c.name,
    cell: (c) => <TableLink to={`/contacts/${c.id}`}>{c.name}</TableLink>,
    wraps: true,
    width: '12.5%',
    widthIn: { nl: '11.5%' },
  },
  {
    id: 'organization',
    header: 'organization',
    kind: 'text',
    value: (c) => c.organization_name,
    cell: (c) => (c.organization_id ? <TableLink to={`/organizations/${c.organization_id}`}>{c.organization_name}</TableLink> : null),
    wraps: true,
    width: '13%',
    widthIn: { nl: '12.3%' },
  },
  { id: 'job_title', header: 'job_title', kind: 'text', value: (c) => c.job_title, wraps: true, width: '14.3%', widthIn: { nl: '14.1%' } },
  { id: 'email', header: 'email', kind: 'text', value: (c) => c.email, wraps: true, width: '19.5%', widthIn: { nl: '18.9%' } },
  { id: 'phone', header: 'phone', kind: 'text', value: (c) => c.phone, width: '10.5%', wraps: true },
  {
    id: 'status',
    header: 'status',
    kind: 'text',
    value: (c) => statusName(c.status),
    sortBy: (c) => STATUSES.indexOf(c.status),
    cell: (c) => <StatusPill status={c.status} />,
    width: '10%',
    widthIn: { nl: '13.2%', es: '11.1%' },
  },
  {
    id: 'added_by',
    header: 'added_by',
    kind: 'text',
    value: (c) => c.created_by_name,
    wraps: true,
    width: '10.7%',
    widthIn: { nl: '11.1%' },
  },
]
const COLUMN_IDS = COLUMNS.map((c) => c.id)
const DEFAULT_SORT: SortState = { id: 'name', desc: false }
const NONE: Contact[] = []

export function ContactsPage() {
  const t = useText()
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
  const options = useMemo(() => statusFilterOptions(all, t), [all, t])

  const add = (
    <Button variant="primary" icon={<Plus size={16} aria-hidden="true" />} onClick={() => setEditing('new')}>
      {t('actions.addContact')}
    </Button>
  )

  return (
    <div className={layout.tablePage}>
      <TableHeader
        title={t('pages.contacts')}
        facts={contacts.data ? formatCount(all.length, 'contact') : undefined}
        add={add}
        search={<SearchBox label={t('tables.search.contact')} value={table.search} onChange={table.setSearch} />}
        filter={
          <FilterButtons
            label={t('tables.filterByStatus')}
            name={t('fields.status')}
            options={options}
            value={table.filter}
            onChange={table.setFilter}
          />
        }
        sortBy={<SortBy columns={COLUMNS} sort={table.sort} onSortChange={table.setSort} />}
      />
      {contacts.isPending ? (
        <SkeletonRows columns={6} label={t('loading.contacts')} />
      ) : contacts.isError ? (
        <LoadProblem what="contacts" error={contacts.error} />
      ) : (
        <DataTable
          label={t('pages.contacts')}
          kind="contact"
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
          empty={<EmptyState message={t('tables.none.contact')}>{add}</EmptyState>}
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
