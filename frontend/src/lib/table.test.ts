import { constructTable, tableFeatures } from '@tanstack/table-core'
import { storeReactivityBindings } from '@tanstack/table-core/store-reactivity-bindings'
import { describe, expect, it } from 'vitest'
import type { Contact } from '../api/types'
import { chooseLanguage } from '../test/language'
import { makeContact, makeDeal } from '../test/records'
import { t } from './language'
import {
  compareText,
  features,
  matchesStage,
  matchesStatus,
  readFilter,
  readSort,
  showingLine,
  STAGE_FILTERS,
  stageFilterOptions,
  statusFilterOptions,
  tableOptions,
  toColumnDefs,
  writeSort,
  type ColumnSpec,
  type SortState,
} from './table'

type Person = { name: string; email: string | null; title: string | null; value: number | null; closes: string | null }

const COLUMNS: ColumnSpec<Person>[] = [
  { id: 'name', header: 'name', kind: 'text', value: (r) => r.name },
  { id: 'email', header: 'email', kind: 'text', value: (r) => r.email },
  { id: 'title', header: 'job_title', kind: 'text', value: (r) => r.title },
  { id: 'value', header: 'value', kind: 'number', value: (r) => r.value },
  { id: 'closes', header: 'close_date', kind: 'date', value: (r) => r.closes },
]

const PEOPLE: Person[] = [
  { name: 'ben Carter', email: 'ben@atlas.example', title: 'Owner', value: 9_000, closes: '2027-01-05' },
  { name: 'Aisha Rahman', email: null, title: 'IT Manager', value: 120_000, closes: '2026-12-20' },
  { name: 'Clara Jensen', email: 'clara@kestrel.example', title: null, value: null, closes: null },
  { name: 'Daniel Kovacs', email: 'dk@SMITHFIELD.example', title: 'Head of Data', value: 45_000, closes: '2026-12-31' },
  { name: 'Item 10', email: null, title: '', value: 10, closes: '2026-12-21' },
  { name: 'Item 9', email: null, title: '', value: 9, closes: '2026-12-22' },
]

function process(sort: SortState, search = '', data: Person[] = PEOPLE): string[] {
  // The same features DataTable uses, run without React.
  const headless = tableFeatures({ ...features, coreReactivityFeature: storeReactivityBindings() })
  const table = constructTable({
    ...tableOptions,
    features: headless,
    columns: toColumnDefs(COLUMNS),
    data,
    state: { sorting: [sort], globalFilter: search },
  })
  return table.getRowModel().rows.map((row) => row.original.name)
}

describe('searching a table', () => {
  it('matches any text column, ignoring capitals', () => {
    const byName = { id: 'name', desc: false }
    expect(process(byName, 'AISHA')).toEqual(['Aisha Rahman'])
    expect(process(byName, 'kestrel')).toEqual(['Clara Jensen'])
    expect(process(byName, 'smithfield')).toEqual(['Daniel Kovacs'])
    expect(process(byName, 'head of')).toEqual(['Daniel Kovacs'])
    expect(process(byName, '  owner ')).toEqual(['ben Carter'])
    expect(process(byName, 'nobody')).toEqual([])
    expect(process(byName, '')).toHaveLength(PEOPLE.length)
  })

  it('searches a column whose first row is empty', () => {
    const emptyFirst = [PEOPLE[1]!, ...PEOPLE.filter((_, i) => i !== 1)]
    expect(emptyFirst[0]!.email).toBeNull()
    expect(process({ id: 'name', desc: false }, 'kestrel', emptyFirst)).toEqual(['Clara Jensen'])
  })

  it("doesn't search number columns", () => {
    expect(process({ id: 'name', desc: false }, '120')).toEqual([])
  })
})

describe('sorting a table', () => {
  it('sorts text both ways, ignoring capitals, with numbers in order', () => {
    expect(process({ id: 'name', desc: false })).toEqual([
      'Aisha Rahman',
      'ben Carter',
      'Clara Jensen',
      'Daniel Kovacs',
      'Item 9',
      'Item 10',
    ])
    expect(process({ id: 'name', desc: true })[0]).toBe('Item 10')
  })

  it('sorts numbers both ways, with empty values last both times', () => {
    expect(process({ id: 'value', desc: false })).toEqual([
      'Item 9',
      'Item 10',
      'ben Carter',
      'Daniel Kovacs',
      'Aisha Rahman',
      'Clara Jensen',
    ])
    expect(process({ id: 'value', desc: true })).toEqual([
      'Aisha Rahman',
      'Daniel Kovacs',
      'ben Carter',
      'Item 10',
      'Item 9',
      'Clara Jensen',
    ])
  })

  it('sorts dates both ways, with empty values last both times', () => {
    expect(process({ id: 'closes', desc: false })).toEqual([
      'Aisha Rahman',
      'Item 10',
      'Item 9',
      'Daniel Kovacs',
      'ben Carter',
      'Clara Jensen',
    ])
    expect(process({ id: 'closes', desc: true }).at(0)).toBe('ben Carter')
    expect(process({ id: 'closes', desc: true }).at(-1)).toBe('Clara Jensen')
  })

  it('puts empty text last both ways', () => {
    for (const desc of [false, true]) {
      const names = process({ id: 'email', desc })
      expect(names.slice(-3).sort()).toEqual(['Aisha Rahman', 'Item 10', 'Item 9'])
      const titles = process({ id: 'title', desc })
      expect(titles.slice(-3).sort()).toEqual(['Clara Jensen', 'Item 10', 'Item 9'])
    }
  })
})

describe("the language's alphabet (LANG-3)", () => {
  it('sorts ñ after n in Spanish, and with it elsewhere', () => {
    const names = ['Nuria', 'Ñandu', 'Navarro']
    expect(names.toSorted(compareText)).toEqual(['Ñandu', 'Navarro', 'Nuria'])
    chooseLanguage('es')
    expect(names.toSorted(compareText)).toEqual(['Navarro', 'Nuria', 'Ñandu'])
  })
})

describe('sorting by an order of its own', () => {
  it('sorts a stage column in stage order while searching its name', () => {
    const order = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']
    type Row = { name: string; stage: string }
    const rows: Row[] = [
      { name: 'a', stage: 'won' },
      { name: 'b', stage: 'new' },
      { name: 'c', stage: 'proposal' },
    ]
    const columns: ColumnSpec<Row>[] = [
      { id: 'stage', header: 'stage', kind: 'text', value: (r) => r.stage, sortBy: (r) => order.indexOf(r.stage) },
    ]
    const headless = tableFeatures({ ...features, coreReactivityFeature: storeReactivityBindings() })
    const run = (desc: boolean, search = '') =>
      constructTable({
        ...tableOptions,
        features: headless,
        columns: toColumnDefs(columns),
        data: rows,
        state: { sorting: [{ id: 'stage', desc }], globalFilter: search },
      })
        .getRowModel()
        .rows.map((r) => r.original.name)
    expect(run(false)).toEqual(['b', 'c', 'a'])
    expect(run(true)).toEqual(['a', 'c', 'b'])
    expect(run(false, 'PROP')).toEqual(['c'])
  })
})

describe('the filter buttons', () => {
  const contacts: Contact[] = [
    makeContact({ id: 1, status: 'lead' }),
    makeContact({ id: 2, status: 'lead' }),
    makeContact({ id: 3, status: 'customer' }),
  ]

  it('counts contacts by status', () => {
    expect(statusFilterOptions(contacts, t)).toEqual([
      { id: 'all', label: 'All', count: 3 },
      { id: 'lead', label: 'Lead', count: 2 },
      { id: 'qualified', label: 'Qualified', count: 0 },
      { id: 'customer', label: 'Customer', count: 1 },
    ])
    expect(contacts.filter((c) => matchesStatus(c, 'lead'))).toHaveLength(2)
    expect(contacts.filter((c) => matchesStatus(c, 'all'))).toHaveLength(3)
  })

  it('counts deals by stage, with Open for the four open stages', () => {
    const deals = [
      makeDeal({ id: 1, stage: 'new' }),
      makeDeal({ id: 2, stage: 'proposal' }),
      makeDeal({ id: 3, stage: 'proposal' }),
      makeDeal({ id: 4, stage: 'won' }),
      makeDeal({ id: 5, stage: 'lost' }),
    ]
    const counts = Object.fromEntries(stageFilterOptions(deals, t).map((o) => [o.id, o.count]))
    expect(counts).toEqual({ all: 5, open: 3, new: 1, qualified: 0, proposal: 2, negotiation: 0, won: 1, lost: 1 })
    expect(stageFilterOptions(deals, t).map((o) => o.label)).toEqual([
      'All',
      'Open',
      'New',
      'Qualified',
      'Proposal',
      'Negotiation',
      'Won',
      'Lost',
    ])
    expect(deals.filter((d) => matchesStage(d, 'open')).map((d) => d.id)).toEqual([1, 2, 3])
    expect(deals.filter((d) => matchesStage(d, 'won')).map((d) => d.id)).toEqual([4])
  })
})

describe('the row count and the address', () => {
  it('says how many rows show out of how many', () => {
    expect(showingLine(12, 3000, 'contact')).toBe('Showing 12 of 3,000 contacts')
    expect(showingLine(1, 1, 'deal')).toBe('Showing 1 of 1 deal')
    expect(showingLine(0, 25, 'organization')).toBe('Showing 0 of 25 organizations')
  })

  it('reads and writes the sort', () => {
    const fallback = { id: 'name', desc: false }
    expect(readSort('-value', ['name', 'value'], fallback)).toEqual({ id: 'value', desc: true })
    expect(readSort('value', ['name', 'value'], fallback)).toEqual({ id: 'value', desc: false })
    expect(readSort('-nonsense', ['name', 'value'], fallback)).toEqual(fallback)
    expect(readSort(null, ['name'], fallback)).toEqual(fallback)
    expect(writeSort({ id: 'close_date', desc: true })).toBe('-close_date')
    expect(writeSort({ id: 'name', desc: false })).toBe('name')
  })

  it('reads the filter, falling back to All', () => {
    expect(readFilter('open', STAGE_FILTERS, 'all')).toBe('open')
    expect(readFilter('nonsense', STAGE_FILTERS, 'all')).toBe('all')
    expect(readFilter(null, STAGE_FILTERS, 'all')).toBe('all')
  })
})
