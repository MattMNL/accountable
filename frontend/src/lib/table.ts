// The tables' logic: searching, sorting, the filter buttons' counts, the "Showing" line, and
// the search, sort and filter kept in the address (Decision 11). DataTable uses these
// TanStack Table features, so the tests here cover the same sorting and searching.
import {
  columnFilteringFeature,
  constructFilterFn,
  constructSortFn,
  createFilteredRowModel,
  createSortedRowModel,
  globalFilteringFeature,
  rowSortingFeature,
  tableFeatures,
  type ColumnDef,
  type RowData,
  type SortFn,
} from '@tanstack/react-table'
import type { ReactNode } from 'react'
import type { Contact, Deal, StageId, StatusId } from '../api/types'
import { formatCount, formatNumber, type Noun } from './format'
import { OPEN_STAGES, STAGES, STATUSES } from './meta'

export type ColumnKind = 'text' | 'number' | 'date'
type Value = string | number | null | undefined
/** What a column holds once empty values are taken out. */
type CellValue = string | number | undefined

type SortKey = string | number

export type ColumnSpec<TRow extends RowData> = {
  id: string
  header: string
  kind: ColumnKind
  /** The value the column sorts and searches by. */
  value: (row: TRow) => Value
  /** Sorts by this instead of the value, such as a stage's place in the order. */
  sortBy?: (row: TRow) => SortKey
  /** What the cell shows, if not the value as text. */
  cell?: (row: TRow) => ReactNode
  /** Text columns are searched unless this says otherwise. */
  searchable?: boolean
  /** Long text goes onto a second line, and a tooltip gives the rest of what two lines can't hold. */
  wraps?: boolean
  /** A width such as "20%". */
  width?: string
}

const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true })

/** Empty values have no value, so they sort last both ways. */
function present(value: Value): CellValue {
  return value === null || value === '' ? undefined : value
}

/** Whether a row has anything in a column. A card leaves out a field with nothing in it (TBL-7). */
export function hasValue<TRow extends RowData>(spec: ColumnSpec<TRow>, row: TRow): boolean {
  return present(spec.value(row)) != null
}

/** What a column shows for a row, in the table's cell or under its label on a card. */
export function cellContent<TRow extends RowData>(spec: ColumnSpec<TRow>, row: TRow): ReactNode {
  return spec.cell ? spec.cell(row) : (spec.value(row) ?? '')
}

export function compareText(a: string, b: string): number {
  return collator.compare(a, b)
}

// Built with TanStack's constructors, which take each row's value and work with every table's rows.
const sortText = constructSortFn({ sort: (a: unknown, b: unknown) => compareText(String(a), String(b)) })

const sortNumber = constructSortFn({ sort: (a: unknown, b: unknown) => Number(a) - Number(b) })

/** Dates are "2026-12-15" strings, which sort as text. */
const sortDate = constructSortFn({
  sort: (a: unknown, b: unknown) => {
    const first = String(a)
    const second = String(b)
    return first < second ? -1 : first > second ? 1 : 0
  },
})

/** Matches when the column's text contains the search, ignoring capitals. */
const searchText = constructFilterFn({
  filter: (value: unknown, search: unknown) => value != null && String(value).toLowerCase().includes(String(search).trim().toLowerCase()),
})

export const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { text: sortText, number: sortNumber, date: sortDate },
  columnFilteringFeature,
  globalFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
  filterFns: { search: searchText },
})

export type Features = typeof features

export function toColumnDefs<TRow extends RowData>(specs: readonly ColumnSpec<TRow>[]): ColumnDef<Features, TRow>[] {
  return specs.map((spec) => ({
    id: spec.id,
    header: spec.header,
    accessorFn: (row: TRow) => present(spec.value(row)),
    sortFn: spec.sortBy ? byOrder(spec.sortBy) : spec.kind,
    sortUndefined: 'last' as const,
    sortDescFirst: false,
    enableGlobalFilter: spec.searchable ?? spec.kind === 'text',
  }))
}

function byOrder<TRow extends RowData>(order: (row: TRow) => SortKey): SortFn<Features, TRow> {
  return (rowA, rowB) => {
    const a = order(rowA.original)
    const b = order(rowB.original)
    return typeof a === 'number' && typeof b === 'number' ? a - b : compareText(String(a), String(b))
  }
}

/** Table options shared by every table. */
export const tableOptions = {
  globalFilterFn: 'search' as const,
  // Columns choose for themselves. By default TanStack only searches a column whose first row
  // has a value, which would skip an email column whenever the first contact has none.
  getColumnCanGlobalFilter: () => true,
  enableSortingRemoval: false,
  enableMultiSort: false,
}

// --- The address: ?q=smith&sort=-value&filter=open --------------------------------------

export type SortState = { id: string; desc: boolean }

/** "name" is ascending and "-value" descending. Anything not a column falls back. */
export function readSort(value: string | null, columns: readonly string[], fallback: SortState): SortState {
  if (!value) return fallback
  const desc = value.startsWith('-')
  const id = desc ? value.slice(1) : value
  return columns.includes(id) ? { id, desc } : fallback
}

export function writeSort(sort: SortState): string {
  return `${sort.desc ? '-' : ''}${sort.id}`
}

export function readFilter<T extends string>(value: string | null, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback
}

/** "Showing 12 of 3,000 contacts" (TBL-5). */
export function showingLine(shown: number, total: number, word: Noun): string {
  return `Showing ${formatNumber(shown)} of ${formatCount(total, word)}`
}

// --- The filter buttons ------------------------------------------------------------------

export type FilterOption<T extends string> = { id: T; label: string; count: number }

export type StatusFilter = 'all' | StatusId
export const STATUS_FILTERS: readonly StatusFilter[] = ['all', ...STATUSES.map((s) => s.id)]

export function statusFilterOptions(contacts: readonly Contact[]): FilterOption<StatusFilter>[] {
  const counts = countBy(contacts, (c) => c.status)
  return [
    { id: 'all', label: 'All', count: contacts.length },
    ...STATUSES.map((s) => ({ id: s.id, label: s.name, count: counts.get(s.id) ?? 0 })),
  ]
}

export function matchesStatus(contact: Contact, filter: StatusFilter): boolean {
  return filter === 'all' || contact.status === filter
}

export type StageFilter = 'all' | 'open' | StageId
export const STAGE_FILTERS: readonly StageFilter[] = ['all', 'open', ...STAGES.map((s) => s.id)]

export function stageFilterOptions(deals: readonly Deal[]): FilterOption<StageFilter>[] {
  const counts = countBy(deals, (d) => d.stage)
  const open = OPEN_STAGES.reduce((sum, stage) => sum + (counts.get(stage) ?? 0), 0)
  return [
    { id: 'all', label: 'All', count: deals.length },
    { id: 'open', label: 'Open', count: open },
    ...STAGES.map((s) => ({ id: s.id, label: s.name, count: counts.get(s.id) ?? 0 })),
  ]
}

export function matchesStage(deal: Deal, filter: StageFilter): boolean {
  if (filter === 'all') return true
  if (filter === 'open') return OPEN_STAGES.includes(deal.stage)
  return deal.stage === filter
}

function countBy<T>(rows: readonly T[], key: (row: T) => string): Map<string, number> {
  const counts = new Map<string, number>()
  for (const row of rows) counts.set(key(row), (counts.get(key(row)) ?? 0) + 1)
  return counts
}
