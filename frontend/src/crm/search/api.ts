import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '../../api/client'
import { keys } from '../api/keys'
import type { SearchResults } from '../api/types'

/** Up to 5 organizations, contacts, deals and active products whose names contain the text (SRCH-1). */
export function useSearch(text: string) {
  const query = text.trim()
  return useQuery({
    queryKey: keys.search(query),
    queryFn: () => api.get<SearchResults>(`/api/search?q=${encodeURIComponent(query)}`),
    enabled: query.length > 0,
    placeholderData: keepPreviousData,
    staleTime: 10_000,
  })
}
