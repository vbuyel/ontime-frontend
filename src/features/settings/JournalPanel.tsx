import { useInfiniteQuery } from '@tanstack/react-query'
import { notificationsApi } from '@/api/notifications.ts'
import type { Notification } from '@/api/types.ts'
import { channelLabel, deliveryLabel, eventLabel } from '@/features/settings/copy.ts'
import { RecordList } from '@/features/settings/RecordList.tsx'
import { useZoneMoment } from '@/features/settings/zone.ts'
import { ListCard } from '@/ui/ListCard.tsx'

const pageLimit = 20

function useJournal() {
  return useInfiniteQuery({
    queryKey: ['notifications', 'log'],
    initialPageParam: null as string | null,
    retry: false,
    queryFn: ({ pageParam, signal }) =>
      notificationsApi.list({ cursor: pageParam, limit: pageLimit }, { auth: true, signal }),
    getNextPageParam: (page) => page.next_cursor || undefined,
  })
}

/** Every notification the organization sent, newest first. */
export function JournalPanel() {
  const journal = useJournal()
  const moment = useZoneMoment()
  return (
    <div className="settings__panel">
      <RecordList
        query={journal}
        emptyTitle="Уведомлений пока нет"
        label="Журнал уведомлений"
        render={(item) => <JournalRow key={item.id} item={item} when={moment(item.created_at)} />}
      />
    </div>
  )
}

function JournalRow({ item, when }: { item: Notification; when: string | null }) {
  return (
    <ListCard title={eventLabel(item.kind)} meta={`${channelLabel(item.channel)} · ${deliveryLabel(item.status)}`}>
      <p className="settings__data">{when ?? 'Время неизвестно'}</p>
    </ListCard>
  )
}
