import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api/client'
import type { SettingsValues } from './schema'

/** The company's settings, with who last changed them and when (SET-4). */
export type Settings = SettingsValues & { updated_at: string; updated_by_name: string }

const PATH = '/api/settings'
const KEY = ['settings'] as const

/** The settings that everyone shares (SET-1). */
export function useSettings() {
  return useQuery({ queryKey: KEY, queryFn: () => api.get<Settings>(PATH) })
}

/** Saves what changed. The answer holds all the settings, so nothing has to be asked for again. */
export function useSaveSettings() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (changes: Partial<SettingsValues>) => api.patch<Settings>(PATH, changes),
    onSuccess: async (saved) => {
      // An answer that's still on its way may be from before the save.
      await client.cancelQueries({ queryKey: KEY })
      client.setQueryData(KEY, saved)
    },
  })
}
