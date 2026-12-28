import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { api } from '../api/client'
import { refreshQueries } from '../api/refresh'
import { apiPath } from '../lib/paths'
import type { ProductValues } from './schema'
import type { Product } from './types'

export const keys = {
  products: () => ['products', 'list'] as const,
  product: (id: number) => ['products', 'detail', id] as const,
}

/** Refreshes what a change to a product affects: the products, and the top bar's search, which finds the active ones. */
export function refreshAfterChange(client: QueryClient): Promise<void> {
  return refreshQueries(client, ['products', 'search'])
}

/** Every product, archived ones included. */
export function useProducts() {
  return useQuery({ queryKey: keys.products(), queryFn: () => api.get<Product[]>(apiPath('product')) })
}

export function useProduct(id: number | null) {
  return useQuery({
    queryKey: keys.product(id ?? 0),
    queryFn: () => api.get<Product>(apiPath('product', id ?? 0)),
    enabled: id !== null,
  })
}

export function useSaveProduct() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }: { id?: number; values: ProductValues }) =>
      id ? api.patch<Product>(apiPath('product', id), values) : api.post<Product>(apiPath('product'), values),
    onSuccess: () => {
      void refreshAfterChange(client)
    },
  })
}
