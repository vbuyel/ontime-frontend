import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { isApiError } from '@/api/http.ts'
import { servicesApi } from '@/api/services.ts'
import { slotWatchesApi } from '@/api/slotWatches.ts'
import type { SlotWatch, SlotWatchStatus } from '@/api/types.ts'
import { BusyButton } from '@/ui/BusyButton.tsx'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { ListCard } from '@/ui/ListCard.tsx'
import { LoadingBlock } from '@/ui/LoadingBlock.tsx'
import { RetryBlock } from '@/ui/RetryBlock.tsx'

const WATCHES_KEY = ['slot-watches'] as const

const statusText: Record<SlotWatchStatus, string> = {
  active: 'Ждём, когда освободится',
  notified: 'Освободилось — мы вам написали',
  cancelled: 'Отменено',
  expired: 'Время прошло',
}

function errorText(error: unknown): string {
  return isApiError(error) ? error.detail || 'Ошибка сервера' : 'Нет соединения с сервером'
}

/** "пт, 24 окт., 18:00–20:00" in the viewer's own clock. */
function formatWindow(watch: SlotWatch): string {
  const day = new Intl.DateTimeFormat('ru', { weekday: 'short', day: 'numeric', month: 'short' })
  const clock = new Intl.DateTimeFormat('ru', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  const start = new Date(watch.window_start)
  const end = new Date(watch.window_end)
  const range = start.getTime() === end.getTime() ? clock.format(start) : `${clock.format(start)}–${clock.format(end)}`
  return `${day.format(start)}, ${range}`
}

/** The client's wishes for busy times, newest first; an active one can be withdrawn. */
export function WatchList() {
  const watches = useQuery({
    queryKey: WATCHES_KEY,
    retry: false,
    queryFn: ({ signal }) => slotWatchesApi.list({ signal }),
  })
  if (watches.isPending) return <LoadingBlock className="visits__list" bars={[96, 96]} />
  if (watches.isError) {
    return <RetryBlock className="visits__list" message={errorText(watches.error)} onRetry={() => void watches.refetch()} />
  }
  if (watches.data.length === 0) {
    return (
      <EmptyState
        title="Вы ничего не ждёте"
        text="Если нужное время занято, оставьте его на шаге выбора времени при записи — мы сообщим, когда оно освободится."
      />
    )
  }
  return (
    <div className="visits__list">
      {watches.data.map((watch) => (
        <WatchRow key={watch.id} watch={watch} />
      ))}
    </div>
  )
}

function WatchRow({ watch }: { watch: SlotWatch }) {
  const service = useQuery({
    queryKey: ['service', watch.service_id],
    retry: false,
    staleTime: 60_000,
    queryFn: ({ signal }) => servicesApi.getById(watch.service_id, { signal }),
  })
  const title = `${service.data?.name ?? 'Услуга'} · ${formatWindow(watch)}`
  return (
    <ListCard title={title} meta={statusText[watch.status]}>
      {watch.status === 'active' ? <CancelWatch id={watch.id} /> : null}
    </ListCard>
  )
}

function CancelWatch({ id }: { id: string }) {
  const queryClient = useQueryClient()
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  async function cancel() {
    setPending(true)
    setFailure(null)
    try {
      await slotWatchesApi.cancel(id)
      await queryClient.invalidateQueries({ queryKey: WATCHES_KEY })
    } catch (error) {
      setFailure(errorText(error))
    } finally {
      setPending(false)
    }
  }
  return (
    <>
      {failure ? <ErrorMessage>{failure}</ErrorMessage> : null}
      <BusyButton variant="quiet" pending={pending} busyLabel="Отменяем…" onClick={() => void cancel()}>
        Больше не ждать
      </BusyButton>
    </>
  )
}
