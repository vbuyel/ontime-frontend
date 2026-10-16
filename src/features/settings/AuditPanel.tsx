import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { auditApi } from '@/api/audit.ts'
import { organizationsApi } from '@/api/organizations.ts'
import type { AuditEntry } from '@/api/types.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { eventLabel, formatAuditData } from '@/features/settings/copy.ts'
import { RecordList } from '@/features/settings/RecordList.tsx'
import { formatVisitMoment } from '@/features/visits/format.ts'
import { ListCard } from '@/ui/ListCard.tsx'

const pageLimit = 20

export function AuditPanel() {
  const auth = useAuth()
  const organizationId = auth.user?.organization_id ?? ''
  const organization = useQuery({
    queryKey: ['organization', organizationId],
    enabled: organizationId !== '',
    retry: false,
    staleTime: 60_000,
    queryFn: ({ signal }) => organizationsApi.getById(organizationId, { signal }),
  })
  const audit = useInfiniteQuery({
    queryKey: ['audit'],
    initialPageParam: null as string | null,
    retry: false,
    queryFn: ({ pageParam, signal }) => auditApi.list({ cursor: pageParam, limit: pageLimit }, { auth: true, signal }),
    getNextPageParam: (page) => page.next_cursor || undefined,
  })

  const timeZone = organization.data?.timezone ?? null

  return (
    <div className="settings__panel">
      <RecordList
        query={audit}
        emptyTitle="Событий пока нет"
        label="Журнал аудита"
        render={(item) => <AuditRow key={item.id} item={item} timeZone={timeZone} zonePending={organization.isPending} />}
      />
    </div>
  )
}

function AuditRow({
  item,
  timeZone,
  zonePending,
}: {
  item: AuditEntry
  timeZone: string | null
  zonePending: boolean
}) {
  const when = !timeZone ? (zonePending ? null : 'Время организации неизвестно') : formatVisitMoment(item.occurred_at, timeZone)
  return (
    <ListCard title={eventLabel(item.event)} meta={when ?? 'Время неизвестно'}>
      <p className="settings__data">{formatAuditData(item.data)}</p>
    </ListCard>
  )
}
