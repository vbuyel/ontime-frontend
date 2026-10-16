import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { checkedPageItems } from '@/api/pages.ts'
import { personnelApi } from '@/api/personnel.ts'
import { loadOrganizationServices } from '@/features/manage/teamForm.ts'

const pageLimit = 50

function useTeamPeople(organizationId: string) {
  return useInfiniteQuery({
    queryKey: ['personnel', 'team', organizationId],
    enabled: organizationId !== '',
    initialPageParam: null as string | null,
    retry: false,
    queryFn: ({ pageParam, signal }) => {
      const filter = { organization_id: organizationId, cursor: pageParam, limit: pageLimit }
      return personnelApi.list(filter, { auth: true, signal })
    },
    getNextPageParam: (page) => page.next_cursor || undefined,
  })
}

/** The organization's masters and its services (to name what each master does). */
export function useTeam(organizationId: string) {
  const people = useTeamPeople(organizationId)
  const services = useQuery({
    queryKey: ['services', 'catalog'],
    retry: false,
    queryFn: ({ signal }) => loadOrganizationServices(signal),
  })
  const items = checkedPageItems(people)
  const loadedEmpty = people.isSuccess && items !== null && items.length === 0
  return { organizationId, people, services, items, loadedEmpty }
}

export type Team = ReturnType<typeof useTeam>
