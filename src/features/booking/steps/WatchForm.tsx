import { useState } from 'react'
import { isApiError } from '@/api/http.ts'
import { slotWatchesApi } from '@/api/slotWatches.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { formatDayLabel, salonInstant } from '@/features/booking/time.ts'
import { BusyButton } from '@/ui/BusyButton.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { TextField } from '@/ui/TextField.tsx'

type WatchFormProps = {
  serviceId: string
  personnelId: string | null
  day: string
  timeZone: string
}

type WatchState = { pending: boolean; done: boolean; failure: string | null }

function failureText(error: unknown): string {
  if (!isApiError(error)) return 'Нет соединения с сервером'
  if (error.status === 409) return 'Это время сейчас свободно — выберите его в списке выше.'
  if (error.status === 429) return 'У вас уже 10 ожиданий. Отмените лишние в «Моих визитах».'
  return error.detail || 'Не удалось сохранить'
}

/** The wanted time as a UTC window; "to" defaults to "from" (one exact slot). */
function windowOf(props: WatchFormProps, from: string, to: string) {
  const start = salonInstant(props.day, from, props.timeZone)
  const end = salonInstant(props.day, to || from, props.timeZone)
  if (!start || !end) return null
  return { window_start: start, window_end: end }
}

function useWatch(props: WatchFormProps) {
  const [state, setState] = useState<WatchState>({ pending: false, done: false, failure: null })
  async function submit(from: string, to: string) {
    const window = windowOf(props, from, to)
    if (!window) return setState({ pending: false, done: false, failure: 'Укажите время' })
    setState({ pending: true, done: false, failure: null })
    try {
      await slotWatchesApi.create({ service_id: props.serviceId, personnel_id: props.personnelId, ...window })
      setState({ pending: false, done: true, failure: null })
    } catch (error) {
      setState({ pending: false, done: false, failure: failureText(error) })
    }
  }
  return { ...state, submit }
}

/** "Нет удобного времени?": a client leaves the time they want and is told when it frees up. */
export function WatchForm(props: WatchFormProps) {
  const user = useAuth().user
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const watch = useWatch(props)
  if (user?.role !== 'customer') return null
  if (watch.done) {
    return (
      <p className="book__note book__watch" role="status">
        Готово! Как только это время освободится, мы напишем вам в Telegram и на почту.
      </p>
    )
  }
  return (
    <form
      className="book__watch"
      onSubmit={(event) => {
        event.preventDefault()
        void watch.submit(from, to)
      }}
    >
      <h3>Нет удобного времени?</h3>
      <p className="book__note">
        Укажите, когда вам удобно {formatDayLabel(props.day) ?? props.day}. Если это время
        освободится, мы сразу сообщим в Telegram и на почту.
      </p>
      {watch.failure ? <ErrorMessage>{watch.failure}</ErrorMessage> : null}
      <div className="book__watch-times">
        <TextField label="С" type="time" required value={from} onChange={(e) => setFrom(e.target.value)} />
        <TextField label="До (необязательно)" type="time" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
      </div>
      <BusyButton type="submit" variant="primary" pending={watch.pending} busyLabel="Сохраняем…" disabled={!from || watch.pending}>
        Сообщить, когда освободится
      </BusyButton>
    </form>
  )
}
