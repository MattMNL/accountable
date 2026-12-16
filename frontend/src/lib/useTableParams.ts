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
 * in between, and a sort would wait its turn (PERF-1). When the address changes for another
 * reason, such as Back, the table follows the address. */
export function useTableParams<F extends string = never>({ columns, defaultSort, filters, defaultFilter }: Options<F>) {
  const [address, setAddress] = useSearchParams()
  const fromAddress: Params = {
    q: address.get('q') ?? '',
    sort: address.get('sort') ?? '',
    filter: address.get('filter') ?? '',
  }
  const addressKey = key(fromAddress)
  const [params, setParams] = useState<Params>(fromAddress)
  const written = useRef(new Set<string>())

  useEffect(() => {
    if (written.current.delete(addressKey)) return
    const [q = '', sort = '', filter = ''] = addressKey.split('\n')
    setParams({ q, sort, filter })
  }, [addressKey])

  const change = useCallback(
    (changes: Partial<Params>) => {
      setParams((current) => {
        const next = { ...current, ...changes }
        written.current.add(key(next))
        return next
      })
      setAddress(
        (current) => {
          const next = new URLSearchParams(current)
          for (const [name, value] of Object.entries(changes)) {
            if (value) next.set(name, value)
            else next.delete(name)
          }
          return next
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
