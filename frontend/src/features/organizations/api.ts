import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api/client'
import { keys, refreshAfterChange } from '../../api/keys'
import type { Organization, OrganizationDetail } from '../../api/types'
import { apiPath } from '../../lib/paths'
import type { OrganizationValues } from './schema'

export function useOrganizations() {
  return useQuery({ queryKey: keys.organizations(), queryFn: () => api.get<Organization[]>(apiPath('organization')) })
}

export function useOrganization(id: number | null) {
  return useQuery({
    queryKey: keys.organization(id ?? 0),
    queryFn: () => api.get<OrganizationDetail>(apiPath('organization', id ?? 0)),
    enabled: id !== null,
  })
}

export function useSaveOrganization() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }: { id?: number; values: Partial<OrganizationValues> }) =>
      id ? api.patch<Organization>(apiPath('organization', id), values) : api.post<Organization>(apiPath('organization'), values),
    onSuccess: () => {
      void refreshAfterChange(client, 'organization')
    },
  })
}
