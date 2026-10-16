import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { personnelApi } from '@/api/personnel.ts'
import type { ScheduleException } from '@/api/types.ts'
import { formatDayLabel, salonDay } from '@/features/booking/time.ts'
import { DeleteExceptionDialog } from '@/features/manage/member/DeleteExceptionDialog.tsx'
import { ExceptionCreate } from '@/features/manage/member/ExceptionCreate.tsx'
import { exceptionLabel } from '@/features/manage/member/exceptionLabel.ts'
import { teamListError } from '@/features/manage/teamForm.ts'
import { Button } from '@/ui/Button.tsx'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { ListCard } from '@/ui/ListCard.tsx'
import { RetryBlock } from '@/ui/RetryBlock.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'

type ExceptionsProps = {
  personnelId: string
  timeZone: string | undefined
  zoneReady: boolean
}

/** Upcoming exceptions, from today in the salon's time zone once that is known. */
function useExceptions({ personnelId, timeZone, zoneReady }: ExceptionsProps) {
  const fromDay = timeZone ? salonDay(timeZone, new Date()) : null
  return useQuery({
    queryKey: ['schedule-exceptions', personnelId, fromDay ?? 'all'],
    enabled: zoneReady,
    retry: false,
    queryFn: ({ signal }) =>
      personnelApi.listScheduleExceptions(personnelId, fromDay ? { from_day: fromDay } : {}, { auth: true, signal }),
  })
}

type ExceptionsQuery = ReturnType<typeof useExceptions>

function useRefreshExceptions(personnelId: string) {
  const queryClient = useQueryClient()
  return async () => {
    await queryClient.invalidateQueries({ queryKey: ['schedule-exceptions', personnelId] })
    await queryClient.invalidateQueries({ queryKey: ['availability'] })
  }
}

/** The exception the owner is about to delete. */
function useRemoving(refresh: () => Promise<void>) {
  const [removing, setRemoving] = useState<ScheduleException | null>(null)
  const close = () => setRemoving(null)
  async function onDeleted() {
    close()
    await refresh()
  }
  return { removing, setRemoving, close, onDeleted }
}

export function ExceptionsSection(props: ExceptionsProps) {
  const exceptions = useExceptions(props)
  const refresh = useRefreshExceptions(props.personnelId)
  const { removing, setRemoving, close, onDeleted } = useRemoving(refresh)
  return (
    <section className="manage__section" aria-labelledby="team-exceptions">
      <ExceptionsIntro />
      <ExceptionCreate personnelId={props.personnelId} onSaved={refresh} />
      <ExceptionsBody exceptions={exceptions} zoneReady={props.zoneReady} onRemove={setRemoving} />
      {removing ? (
        <DeleteExceptionDialog
          personnelId={props.personnelId}
          exception={removing}
          onClose={close}
          onDeleted={onDeleted}
        />
      ) : null}
    </section>
  )
}

function ExceptionsIntro() {
  return (
    <>
      <h2 id="team-exceptions">Исключения</h2>
      <p className="manage__note">
        Один день: выходной или другие часы. Если записи выпадут из новых часов, день не меняется.
      </p>
    </>
  )
}

type ExceptionsBodyProps = {
  exceptions: ExceptionsQuery
  zoneReady: boolean
  onRemove: (row: ScheduleException) => void
}

function ExceptionsBody({ exceptions, zoneReady, onRemove }: ExceptionsBodyProps) {
  const rows = exceptions.isSuccess && Array.isArray(exceptions.data) ? exceptions.data : null
  if (!zoneReady || exceptions.isPending) {
    return (
      <div aria-busy="true" aria-label="Загружаем">
        <Skeleton height={72} />
      </div>
    )
  }
  if (!rows) {
    const message = exceptions.isError
      ? teamListError(exceptions.error, 'Не удалось загрузить исключения')
      : 'Сервер вернул непонятный ответ'
    return <RetryBlock className="manage__list" message={message} onRetry={() => void exceptions.refetch()} />
  }
  if (rows.length === 0) {
    return <EmptyState title="Исключений нет" text="Выходные и другие часы на отдельные даты появятся здесь." />
  }
  return <ExceptionList rows={rows} onRemove={onRemove} />
}

function ExceptionList({ rows, onRemove }: { rows: ScheduleException[]; onRemove: (row: ScheduleException) => void }) {
  return (
    <div className="manage__list">
      {rows.map((row) => (
        <ListCard key={row.id} title={formatDayLabel(row.day) ?? row.day} meta={exceptionLabel(row)}>
          <div className="manage__row-actions">
            <Button variant="danger" onClick={() => onRemove(row)}>
              Удалить
            </Button>
          </div>
        </ListCard>
      ))}
    </div>
  )
}
