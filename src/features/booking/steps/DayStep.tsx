import { useState } from 'react'
import { addDays, formatDayLabel, mondayOf } from '@/features/booking/time.ts'
import { Pick, PickMeta } from '@/features/booking/steps/common.tsx'
import { Button } from '@/ui/Button.tsx'

type DayStepProps = {
  today: string
  selected: string | null
  onPick: (day: string) => void
}

/** A week of days at a time, opening on the selected day's week (or this week). */
export function DayStep({ today, selected, onPick }: DayStepProps) {
  const [weekStart, setWeekStart] = useState(() => mondayOf(selected && selected >= today ? selected : today))
  const days = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index))
  return (
    <div className="book__stack">
      <WeekNav
        canGoBack={weekStart > mondayOf(today)}
        onShift={(shift) => setWeekStart((current) => addDays(current, shift))}
      />
      <div className="book__list">
        {days.map((day) => (
          <DayPick key={day} day={day} today={today} selected={selected} onPick={onPick} />
        ))}
      </div>
      <p className="book__note">Дни идут по календарю организации. Прошедшие дни выбрать нельзя.</p>
    </div>
  )
}

function WeekNav({ canGoBack, onShift }: { canGoBack: boolean; onShift: (days: number) => void }) {
  return (
    <div className="book__week">
      <Button variant="quiet" disabled={!canGoBack} onClick={() => onShift(-7)}>
        Предыдущая неделя
      </Button>
      <Button variant="quiet" onClick={() => onShift(7)}>
        Следующая неделя
      </Button>
    </div>
  )
}

function DayPick({ day, today, selected, onPick }: DayStepProps & { day: string }) {
  const past = day < today
  const title = (
    <>
      {formatDayLabel(day) ?? day}
      {day === today ? ' · сегодня' : ''}
    </>
  )
  return (
    <Pick
      title={title}
      meta={past ? <PickMeta>Этот день уже прошёл</PickMeta> : null}
      disabled={past}
      pressed={day === selected}
      onClick={() => onPick(day)}
    />
  )
}
