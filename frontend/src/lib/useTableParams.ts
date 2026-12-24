import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { readFilter, readSort, writeSort, type SortState } from './table'

type Options<F extends string> = {
  columns: readonly string[]
  defaultSort: SortState
  filters?: readonly F[]
  defaultFilter?: F
}

type Params = { q: string; sort: string; filter: string }

function key(params: Params): string {
  return `${params.q}\n${params.sort}\n${params.filter}`
}

/** A table's search, sort and filter, kept in the address so a refresh and Back keep them
 * (Decision 11). Each change replaces the address rather than adding to the history.
 *
 * The table keeps its own copy and the address follows it. The router changes the address in a
 * transition, a moment later: a search box that showed only the address would lose keys typed
 * in between, and a sort would wait its turn (PERF-1). A second change can also come before the
 * address has the first, so each one writes the whole of the table's latest copy. When the address
 * changes for another reason, such as Back, the table follows the address. */
export function useTableParams<F extends string = never>({ columns, defaultSort, filters, defaultFilter }: Options<F>) {
  const [address, setAddress] = useSearchParams()
  const fromAddress: Params = {
    q: address.get('q') ?? '',
    sort: address.get('sort') ?? '',
    filter: address.get('filter') ?? '',
  }
  const addressKey = key(fromAddress)
  const [params, setParams] = useState<Params>(fromAddress)
  // The table's copy as of the last change, which may not have been drawn yet.
  const latest = useRef(params)
  const written = useRef(new Set<string>())

  useEffect(() => {
    const hasCaughtUp = addressKey === key(latest.current)
    // An earlier change of the table's own, with a later one still on its way.
    if (!hasCaughtUp && written.current.has(addressKey)) return
    // The router can skip an address that a later one replaced at once. Forget those here, or a
    // link to one of them would look like the table's own change.
    written.current.clear()
    if (hasCaughtUp) return
    const [q = '', sort = '', filter = ''] = addressKey.split('\n')
    latest.current = { q, sort, filter }
    setParams(latest.current)
  }, [addressKey])

  const change = useCallback(
    (changes: Partial<Params>) => {
      const next = { ...latest.current, ...changes }
      latest.current = next
      written.current.add(key(next))
      setParams(next)
      setAddress(
        (current) => {
          const nextAddress = new URLSearchParams(current)
          for (const [name, value] of Object.entries(next)) {
            if (value) nextAddress.set(name, value)
            else nextAddress.delete(name)
          }
          return nextAddress
        },
        { replace: true },
      )
    },
    [setAddress],
  )

  const sort = useMemo(() => readSort(params.sort || null, columns, defaultSort), [params.sort, columns, defaultSort])
  const filter = filters && defaultFilter ? readFilter(params.filter || null, filters, defaultFilter) : undefined

  return {
    search: params.q,
    setSearch: useCallback((value: string) => change({ q: value }), [change]),
    sort,
    setSort: useCallback(
      (next: SortState) => {
        const same = next.id === defaultSort.id && next.desc === defaultSort.desc
        change({ sort: same ? '' : writeSort(next) })
      },
      [change, defaultSort],
    ),
    filter: filter as F,
    setFilter: useCallback((value: F) => change({ filter: value === defaultFilter ? '' : value }), [change, defaultFilter]),
  }
}
