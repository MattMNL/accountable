import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api/client'
import { keys, refreshAfterChange } from '../../api/keys'
import type { Contact, ContactDetail } from '../../api/types'
import { apiPath } from '../../lib/paths'
import type { ContactValues } from './schema'

export function useContacts() {
  return useQuery({ queryKey: keys.contacts(), queryFn: () => api.get<Contact[]>(apiPath('contact')) })
}

export function useContact(id: number | null) {
  return useQuery({
    queryKey: keys.contact(id ?? 0),
    queryFn: () => api.get<ContactDetail>(apiPath('contact', id ?? 0)),
    enabled: id !== null,
  })
}

export function useSaveContact() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }: { id?: number; values: Partial<ContactValues> }) =>
      id ? api.patch<Contact>(apiPath('contact', id), values) : api.post<Contact>(apiPath('contact'), values),
    onSuccess: () => {
      void refreshAfterChange(client, 'contact')
    },
  })
}
