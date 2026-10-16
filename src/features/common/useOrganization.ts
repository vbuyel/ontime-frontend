import { useQuery } from '@tanstack/react-query'
import { organizationsApi } from '@/api/organizations.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'

/** An organization by id (public data, cached for a minute); idle while the id is empty. */
export function useOrganization(organizationId: string) {
  return useQuery({
    queryKey: ['organization', organizationId],
    enabled: organizationId !== '',
    retry: false,
    staleTime: 60_000,
    queryFn: ({ signal }) => organizationsApi.getById(organizationId, { signal }),
  })
}

export type OrganizationQuery = ReturnType<typeof useOrganization>

/** The signed-in person's own organization. */
export function useOwnOrganization() {
  const organizationId = useAuth().user?.organization_id ?? ''
  return { organizationId, organization: useOrganization(organizationId) }
}
