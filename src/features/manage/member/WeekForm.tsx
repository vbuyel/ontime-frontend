import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { personnelApi } from '@/api/personnel.ts'
import type { WorkingHours } from '@/api/types.ts'
import {
  NoticeLines,
  refuse,
  useNotice,
  useNoticedSave,
  type Notice,
  type Refusal,
} from '@/features/manage/member/useNotice.tsx'
import {
  hoursFromWeek,
  sameWeek,
  teamListError,
  teamSaveFailure,
  weekdayLabels,
  weekFromHours,
  type DayDraft,
} from '@/features/manage/teamForm.ts'
import { BusyButton } from '@/ui/BusyButton.tsx'
import { RetryBlock } from '@/ui/RetryBlock.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import { TextField } from '@/ui/TextField.tsx'

function useWorkingHours(personnelId: string) {
  return useQuery({
    queryKey: ['working-hours', personnelId],
    retry: false,
    queryFn: ({ signal }) => personnelApi.listWorkingHours(personnelId, { auth: true, signal }),
  })
}

type HoursQuery = ReturnType<typeof useWorkingHours>
type WeekPayload = Extract<ReturnType<typeof hoursFromWeek>, { hours: unknown }>['hours']

function usePersistWeek(personnelId: string) {
  const queryClient = useQueryClient()
  return async (hours: WeekPayload) => {
    const saved = await personnelApi.replaceWorkingHours(personnelId, hours, { auth: true })
    queryClient.setQueryData(['working-hours', personnelId], saved)
    void queryClient.invalidateQueries({ queryKey: ['working-hours', personnelId] })
    void queryClient.invalidateQueries({ queryKey: ['availability'] })
  }
}

/** Why the shown week is not saved, or the hours to save. */
function planWeek(shown: DayDraft[], rows: WorkingHours[]): Refusal | { hours: WeekPayload } {
  const payload = hoursFromWeek(shown)
  if ('text' in payload) return { banner: payload.text }
  if (sameWeek(shown, rows)) return { note: 'Неделя не изменилась' }
  return payload
}

function weekSaveError(error: unknown): string {
  const failure = teamSaveFailure(error, true)
  return failure.kind === 'fields' ? 'Проверьте часы' : failure.text
}

/** The edited week, or the saved one while nothing is edited. */
function useDays(rows: WorkingHours[]) {
  const [days, setDays] = useState<DayDraft[] | null>(null)
  const shown = days ?? weekFromHours(rows)
  function edit(weekday: number, key: 'start' | 'end', value: string) {
    setDays(shown.map((day, index) => (index === weekday ? { ...day, [key]: value } : day)))
  }
  return { shown, edit, reset: () => setDays(null) }
}

function useStoreWeek(personnelId: string, notice: Notice, onSaved: () => void) {
  const saving = useNoticedSave(notice, weekSaveError)
  const persist = usePersistWeek(personnelId)
  const store = (hours: WeekPayload) =>
    saving.save(async () => {
      await persist(hours)
      onSaved()
      return 'Неделя сохранена'
    })
  return { pending: saving.pending, store }
}

/** The week is saved as a whole. */
function useWeekDraft(personnelId: string, rows: WorkingHours[]) {
  const days = useDays(rows)
  const notice = useNotice()
  const saving = useStoreWeek(personnelId, notice, days.reset)
  function edit(weekday: number, key: 'start' | 'end', value: string) {
    days.edit(weekday, key, value)
    notice.clear()
  }
  async function save() {
    if (saving.pending) return
    const plan = planWeek(days.shown, rows)
    if (!('hours' in plan)) return refuse(notice, plan)
    await saving.store(plan.hours)
  }
  return { shown: days.shown, pending: saving.pending, notice, edit, save }
}

export function WeekForm({ personnelId }: { personnelId: string }) {
  const hours = useWorkingHours(personnelId)
  const rows = hours.isSuccess && Array.isArray(hours.data) ? hours.data : null
  return (
    <section className="manage__section" aria-labelledby="team-week">
      <h2 id="team-week">Неделя</h2>
      <p className="manage__note">Неделя с понедельника. Пустой день — выходной. Одна кнопка сохраняет всю неделю.</p>
      {rows ? <WeekEditor personnelId={personnelId} rows={rows} /> : <WeekLoadState hours={hours} />}
    </section>
  )
}

function WeekLoadState({ hours }: { hours: HoursQuery }) {
  if (hours.isPending) {
    return (
      <div aria-busy="true" aria-label="Загружаем">
        <Skeleton height={220} />
      </div>
    )
  }
  const message = hours.isError
    ? teamListError(hours.error, 'Не удалось загрузить неделю')
    : 'Сервер вернул непонятный ответ'
  return <RetryBlock className="manage__list" message={message} onRetry={() => void hours.refetch()} />
}

function WeekEditor({ personnelId, rows }: { personnelId: string; rows: WorkingHours[] }) {
  const week = useWeekDraft(personnelId, rows)
  return (
    <>
      <NoticeLines notice={week.notice} />
      <WeekDays week={week} />
      <BusyButton variant="primary" pending={week.pending} busyLabel="Сохраняем…" onClick={() => void week.save()}>
        Сохранить неделю
      </BusyButton>
    </>
  )
}

function WeekDays({ week }: { week: ReturnType<typeof useWeekDraft> }) {
  return (
    <div className="manage__week">
      {weekdayLabels.map((label, weekday) => (
        <DayRow
          key={label}
          label={label}
          day={week.shown[weekday] ?? { start: '', end: '' }}
          disabled={week.pending}
          onStart={(value) => week.edit(weekday, 'start', value)}
          onEnd={(value) => week.edit(weekday, 'end', value)}
        />
      ))}
    </div>
  )
}

type DayRowProps = {
  label: string
  day: DayDraft
  disabled: boolean
  onStart: (value: string) => void
  onEnd: (value: string) => void
}

function DayRow({ label, day, disabled, onStart, onEnd }: DayRowProps) {
  const labelId = useId()
  return (
    <div className="manage__day" role="group" aria-labelledby={labelId}>
      <p id={labelId} className="manage__day-label">
        {label}
      </p>
      <TimeField label="Начало" value={day.start} disabled={disabled} onChange={onStart} />
      <TimeField label="Конец" value={day.end} disabled={disabled} onChange={onEnd} />
    </div>
  )
}

type TimeFieldProps = { label: string; value: string; disabled: boolean; onChange: (value: string) => void }

function TimeField({ label, value, disabled, onChange }: TimeFieldProps) {
  return (
    <TextField
      label={label}
      type="time"
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
    />
  )
}
