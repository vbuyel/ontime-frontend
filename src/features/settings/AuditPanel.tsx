import { useInfiniteQuery } from '@tanstack/react-query'
import { auditApi } from '@/api/audit.ts'
import type { AuditEntry } from '@/api/types.ts'
import { eventLabel, formatAuditData } from '@/features/settings/copy.ts'
import { RecordList } from '@/features/settings/RecordList.tsx'
import { useZoneMoment } from '@/features/settings/zone.ts'
import { ListCard } from '@/ui/ListCard.tsx'

const pageLimit = 20

function useAudit() {
  return useInfiniteQuery({
    queryKey: ['audit'],
    initialPageParam: null as string | null,
    retry: false,
    queryFn: ({ pageParam, signal }) => auditApi.list({ cursor: pageParam, limit: pageLimit }, { auth: true, signal }),
    getNextPageParam: (page) => page.next_cursor || undefined,
  })
}

/** Who changed what in the organization. */
export function AuditPanel() {
  const audit = useAudit()
  const moment = useZoneMoment()
  return (
    <div className="settings__panel">
      <RecordList
        query={audit}
        emptyTitle="Событий пока нет"
        label="Журнал аудита"
        render={(item) => <AuditRow key={item.id} item={item} when={moment(item.occurred_at)} />}
      />
    </div>
  )
}

function AuditRow({ item, when }: { item: AuditEntry; when: string | null }) {
  return (
    <ListCard title={eventLabel(item.event)} meta={when ?? 'Время неизвестно'}>
      <p className="settings__data">{formatAuditData(item.data)}</p>
    </ListCard>
  )
}
