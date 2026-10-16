import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { notificationsApi } from '@/api/notifications.ts'
import { organizationsApi } from '@/api/organizations.ts'
import type { Notification } from '@/api/types.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { channelLabel, deliveryLabel, eventLabel } from '@/features/settings/copy.ts'
import { RecordList } from '@/features/settings/RecordList.tsx'
import { formatVisitMoment } from '@/features/visits/format.ts'
import { ListCard } from '@/ui/ListCard.tsx'

const pageLimit = 20

export function JournalPanel() {
  const auth = useAuth()
  const organizationId = auth.user?.organization_id ?? ''
  const organization = useQuery({
    queryKey: ['organization', organizationId],
    enabled: organizationId !== '',
    retry: false,
    staleTime: 60_000,
    queryFn: ({ signal }) => organizationsApi.getById(organizationId, { signal }),
  })
  const journal = useInfiniteQuery({
    queryKey: ['notifications', 'log'],
    initialPageParam: null as string | null,
    retry: false,
    queryFn: ({ pageParam, signal }) =>
      notificationsApi.list({ cursor: pageParam, limit: pageLimit }, { auth: true, signal }),
    getNextPageParam: (page) => page.next_cursor || undefined,
  })

  const timeZone = organization.data?.timezone ?? null

  return (
    <div className="settings__panel">
      <RecordList
        query={journal}
        emptyTitle="Уведомлений пока нет"
        label="Журнал уведомлений"
        render={(item) => (
          <JournalRow key={item.id} item={item} timeZone={timeZone} zonePending={organization.isPending} />
        )}
      />
    </div>
  )
}

function JournalRow({
  item,
  timeZone,
  zonePending,
}: {
  item: Notification
  timeZone: string | null
  zonePending: boolean
}) {
  const when = !timeZone ? (zonePending ? null : 'Время организации неизвестно') : formatVisitMoment(item.created_at, timeZone)
  return (
    <ListCard title={eventLabel(item.kind)} meta={`${channelLabel(item.channel)} · ${deliveryLabel(item.status)}`}>
      <p className="settings__data">{when ?? 'Время неизвестно'}</p>
    </ListCard>
  )
}
