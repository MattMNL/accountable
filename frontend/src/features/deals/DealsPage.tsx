import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { TableLink } from '../../components/DataTable/TableLink'
import type { Deal } from '../../api/types'
import { Button } from '../../components/Button'
import { DataTable } from '../../components/DataTable/DataTable'
import { SortBy } from '../../components/DataTable/SortBy'
import { TableHeader } from '../../components/DataTable/TableHeader'
import { DateText } from '../../components/DateText'
import { EmptyState } from '../../components/EmptyState'
import { FilterButtons } from '../../components/FilterButtons'
import layout from '../../components/Layout.module.css'
import { LoadProblem } from '../../components/LoadProblem'
import { LatePill } from '../../components/Pill'
import { SearchBox } from '../../components/SearchBox'
import { SkeletonRows } from '../../components/Skeleton'
import { StageLabel, StageMarker } from '../../components/StageMarker'
import { formatCount, formatMoney, formatPercent, noun } from '../../lib/format'
import { STAGE_IDS, stageName } from '../../lib/meta'
import { matchesStage, STAGE_FILTERS, stageFilterOptions, type ColumnSpec, type SortState, type StageFilter } from '../../lib/table'
import { useTableParams } from '../../lib/useTableParams'
import { useDeleteRecord } from '../shared/useDeleteRecord'
import { useDeals } from './api'
import { DealForm } from './DealForm'
import styles from './Deals.module.css'

const COLUMNS: ColumnSpec<Deal>[] = [
  {
    id: 'name',
    header: 'Name',
    kind: 'text',
    value: (d) => d.name,
    cell: (d) => <TableLink to={`/deals/${d.id}`}>{d.name}</TableLink>,
    wraps: true,
    width: '16.7%',
  },
  {
    id: 'organization',
    header: 'Organization',
    kind: 'text',
    value: (d) => d.organization_name,
    cell: (d) => <TableLink to={`/organizations/${d.organization_id}`}>{d.organization_name}</TableLink>,
    wraps: true,
    width: '12.3%',
  },
  {
    id: 'main_contact',
    header: 'Main contact',
    kind: 'text',
    value: (d) => d.main_contact_name,
    cell: (d) => (d.main_contact_id ? <TableLink to={`/contacts/${d.main_contact_id}`}>{d.main_contact_name}</TableLink> : null),
    wraps: true,
    width: '9%',
  },
  {
    id: 'stage',
    header: 'Stage',
    kind: 'text',
    value: (d) => stageName(d.stage),
    sortBy: (d) => STAGE_IDS.indexOf(d.stage),
    cell: (d) => <StageLabel stage={d.stage} />,
    width: '11.6%',
  },
  { id: 'value', header: 'Value', kind: 'number', value: (d) => d.value, cell: (d) => formatMoney(d.value), width: '11.1%' },
  {
    id: 'probability',
    header: 'Probability',
    kind: 'number',
    value: (d) => d.probability,
    cell: (d) => formatPercent(d.probability),
    width: '10.4%',
  },
  {
    id: 'close_date',
    header: 'Close date',
    kind: 'date',
    value: (d) => d.close_date,
    cell: (d) => (
      <span className={styles.close}>
        {d.is_late ? <LatePill /> : null}
        <DateText value={d.close_date} />
      </span>
    ),
    width: '11.8%',
  },
  { id: 'added_by', header: 'Added by', kind: 'text', value: (d) => d.created_by_name, wraps: true, width: '8.7%' },
]
const COLUMN_IDS = COLUMNS.map((c) => c.id)
const DEFAULT_SORT: SortState = { id: 'close_date', desc: false }
const NOUN = noun('deal')
const NONE: Deal[] = []

export function DealsPage() {
  const deals = useDeals()
  const table = useTableParams<StageFilter>({
    columns: COLUMN_IDS,
    defaultSort: DEFAULT_SORT,
    filters: STAGE_FILTERS,
    defaultFilter: 'all',
  })
  const [editing, setEditing] = useState<Deal | 'new' | null>(null)
  const remove = useDeleteRecord('deal')
  const all = deals.data ?? NONE
  const rows = useMemo(() => (table.filter === 'all' ? all : all.filter((d) => matchesStage(d, table.filter))), [all, table.filter])
  const options = useMemo(() => stageFilterOptions(all), [all])

  const add = (
    <Button variant="primary" icon={<Plus size={16} aria-hidden="true" />} onClick={() => setEditing('new')}>
      Add deal
    </Button>
  )

  return (
    <div className={layout.tablePage}>
      <TableHeader
        title="Deals"
        facts={deals.data ? formatCount(all.length, NOUN) : undefined}
        add={add}
        search={<SearchBox label="Search deals" value={table.search} onChange={table.setSearch} />}
        filter={
          <FilterButtons
            label="Filter by stage"
            name="Stage"
            options={options}
            value={table.filter}
            onChange={table.setFilter}
            marker={(id) => (id === 'all' || id === 'open' ? null : <StageMarker stage={id} size={12} />)}
          />
        }
        sortBy={<SortBy columns={COLUMNS} sort={table.sort} onSortChange={table.setSort} />}
        isFilterWide
      />
      {deals.isPending ? (
        <SkeletonRows columns={7} label="Loading deals" />
      ) : deals.isError ? (
        <LoadProblem what="deals" error={deals.error} />
      ) : (
        <DataTable
          label="Deals"
          noun={NOUN}
          rows={rows}
          total={all.length}
          columns={COLUMNS}
          search={table.search}
          sort={table.sort}
          onSortChange={table.setSort}
          getRowId={(d) => String(d.id)}
          rowName={(d) => d.name}
          onEdit={(d) => setEditing(d)}
          onDelete={(d) => remove.ask(d)}
          empty={<EmptyState message="No deals yet.">{add}</EmptyState>}
        />
      )}
      <DealForm
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        deal={editing && editing !== 'new' ? editing : undefined}
      />
      {remove.dialog}
    </div>
  )
}
