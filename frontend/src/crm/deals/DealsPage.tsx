import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button } from '../../components/Button'
import { DataTable } from '../../components/DataTable/DataTable'
import { SortBy } from '../../components/DataTable/SortBy'
import { TableHeader } from '../../components/DataTable/TableHeader'
import { TableLink } from '../../components/DataTable/TableLink'
import { DateText } from '../../components/DateText'
import { EmptyState } from '../../components/EmptyState'
import { FilterButtons } from '../../components/FilterButtons'
import layout from '../../components/Layout.module.css'
import { LoadProblem } from '../../components/LoadProblem'
import { LatePill } from '../../components/Pill'
import { SearchBox } from '../../components/SearchBox'
import { SkeletonRows } from '../../components/Skeleton'
import { formatCount, formatMoney, formatPercent } from '../../lib/format'
import { useText } from '../../lib/language'
import { type ColumnSpec, type SortState } from '../../lib/table'
import { useTableParams } from '../../lib/useTableParams'
import type { Deal } from '../api/types'
import { StageLabel, StageMarker } from '../components/StageMarker'
import { matchesStage, STAGE_FILTERS, stageFilterOptions, type StageFilter } from '../lib/filters'
import { STAGE_IDS, stageName } from '../lib/meta'
import { useDeleteRecord } from '../lib/useDeleteRecord'
import { useDeals } from './api'
import { DealForm } from './DealForm'
import styles from './Deals.module.css'

const COLUMNS: ColumnSpec<Deal>[] = [
  {
    id: 'name',
    header: 'name',
    kind: 'text',
    value: (d) => d.name,
    cell: (d) => <TableLink to={`/deals/${d.id}`}>{d.name}</TableLink>,
    wraps: true,
    width: '16.7%',
    widthIn: { es: '16.3%' },
  },
  {
    id: 'organization',
    header: 'organization',
    kind: 'text',
    value: (d) => d.organization_name,
    cell: (d) => <TableLink to={`/organizations/${d.organization_id}`}>{d.organization_name}</TableLink>,
    wraps: true,
    width: '12.3%',
  },
  {
    id: 'main_contact',
    header: 'main_contact',
    kind: 'text',
    value: (d) => d.main_contact_name,
    cell: (d) => (d.main_contact_id ? <TableLink to={`/contacts/${d.main_contact_id}`}>{d.main_contact_name}</TableLink> : null),
    wraps: true,
    width: '9%',
    widthIn: { es: '9.5%' },
  },
  {
    id: 'stage',
    header: 'stage',
    kind: 'text',
    value: (d) => stageName(d.stage),
    sortBy: (d) => STAGE_IDS.indexOf(d.stage),
    cell: (d) => <StageLabel stage={d.stage} />,
    width: '11.6%',
  },
  { id: 'value', header: 'value', kind: 'number', value: (d) => d.value, cell: (d) => formatMoney(d.value), width: '11.1%' },
  {
    id: 'probability',
    header: 'probability',
    kind: 'number',
    value: (d) => d.probability,
    cell: (d) => formatPercent(d.probability),
    width: '10.4%',
    widthIn: { nl: '7.6%', es: '10.1%' },
  },
  {
    id: 'close_date',
    header: 'close_date',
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
  {
    id: 'added_by',
    header: 'added_by',
    kind: 'text',
    value: (d) => d.created_by_name,
    wraps: true,
    width: '8.7%',
    widthIn: { nl: '11.2%', es: '8.9%' },
  },
]
const COLUMN_IDS = COLUMNS.map((c) => c.id)
const DEFAULT_SORT: SortState = { id: 'close_date', desc: false }
const NONE: Deal[] = []

export function DealsPage() {
  const t = useText()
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
  const options = useMemo(() => stageFilterOptions(all, t), [all, t])

  const add = (
    <Button variant="primary" icon={<Plus size={16} aria-hidden="true" />} onClick={() => setEditing('new')}>
      {t('actions.addDeal')}
    </Button>
  )

  return (
    <div className={layout.tablePage}>
      <TableHeader
        title={t('pages.deals')}
        facts={deals.data ? formatCount(all.length, 'deal') : undefined}
        add={add}
        search={<SearchBox label={t('tables.search.deal')} value={table.search} onChange={table.setSearch} />}
        filter={
          <FilterButtons
            label={t('tables.filterByStage')}
            name={t('fields.stage')}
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
        <SkeletonRows columns={7} label={t('loading.deals')} />
      ) : deals.isError ? (
        <LoadProblem what="deals" error={deals.error} />
      ) : (
        <DataTable
          label={t('pages.deals')}
          kind="deal"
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
          empty={<EmptyState message={t('tables.none.deal')}>{add}</EmptyState>}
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
