import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useRef } from 'react'
import { api, errorMessage } from '../api/client'
import { useToast } from '../components/Toasts'
import { t } from '../lib/language'
import { apiPath } from '../lib/paths'
import { refreshAfterChange } from './api'
import type { Product } from './types'

/** Archives a product, or restores an archived one, and says so (PROD-5). It doesn't ask first, because each undoes the
 * other. */
export function useArchive(): (product: Product) => Promise<void> {
  const client = useQueryClient()
  const toast = useToast()
  // The products being saved. A second press before the page shows the first one's result does nothing.
  const saving = useRef(new Set<number>())
  return useCallback(
    async ({ id, name, is_active }: Product) => {
      if (saving.current.has(id)) return
      saving.current.add(id)
      try {
        await api.patch<Product>(apiPath('product', id), { is_active: !is_active })
        toast(t(is_active ? 'done.productArchived' : 'done.productRestored'))
        await refreshAfterChange(client)
      } catch (error) {
        toast(t(is_active ? 'products.archiveFailed' : 'products.restoreFailed', { name, problem: errorMessage(error) }), 'error')
      } finally {
        saving.current.delete(id)
      }
    },
    [client, toast],
  )
}
