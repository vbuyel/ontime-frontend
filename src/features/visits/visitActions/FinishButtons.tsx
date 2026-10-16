import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { Booking } from '@/api/types.ts'
import { finishErrorText } from '@/features/visits/visitActions/errors.ts'
import { transitionBooking } from '@/features/visits/visitActions/publish.ts'
import { BusyButton } from '@/ui/BusyButton.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'

type Outcome = 'completed' | 'no_show'

/** Why the visit did not end up in the asked status, if it did not. */
function unchangedText(updated: Booking, status: Outcome): string | null {
  if (updated.status === status) return null
  return updated.status === 'cancelled' ? 'Запись отменена и не завершена.' : 'Статус визита не изменился.'
}

function useFinish(booking: Booking) {
  const queryClient = useQueryClient()
  const [pending, setPending] = useState<Outcome | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  async function finish(status: Outcome) {
    if (pending) return
    setPending(status)
    setNotice(null)
    try {
      setNotice(unchangedText(await transitionBooking(queryClient, booking, status), status))
    } catch (error) {
      setNotice(finishErrorText(error))
    } finally {
      setPending(null)
    }
  }
  return { pending, notice, finish }
}

/** "Completed" and "did not come" for a visit that has started. */
export function VisitFinishButtons({ booking }: { booking: Booking }) {
  const { pending, notice, finish } = useFinish(booking)
  return (
    <div className="visit-actions">
      {notice ? <ErrorMessage>{notice}</ErrorMessage> : null}
      <div className="visit-actions__row">
        <BusyButton
          variant="normal"
          pending={pending === 'completed'}
          disabled={pending !== null}
          busyLabel="Завершаем…"
          onClick={() => void finish('completed')}
        >
          Завершить
        </BusyButton>
        <NoShowButton pending={pending} onClick={() => void finish('no_show')} />
      </div>
    </div>
  )
}

function NoShowButton({ pending, onClick }: { pending: Outcome | null; onClick: () => void }) {
  return (
    <BusyButton
      variant="danger"
      pending={pending === 'no_show'}
      disabled={pending !== null}
      busyLabel="Отмечаем…"
      onClick={onClick}
    >
      Не пришёл
    </BusyButton>
  )
}
