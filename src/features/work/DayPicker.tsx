import { addDays, formatDayLabel } from '@/features/booking/time.ts'
import { isCalendarDay } from '@/features/work/day.ts'
import { Button } from '@/ui/Button.tsx'
import { TextField } from '@/ui/TextField.tsx'

/** Class names of the page the picker sits on. */
export type DayPickerClasses = { box: string; nav: string; note: string }

type DayPickerProps = {
  day: string
  today: string
  classes: DayPickerClasses
  onDay: (day: string) => void
}

/** A date field with previous / today / next buttons and the chosen day spelled out. */
export function DayPicker({ day, today, classes, onDay }: DayPickerProps) {
  const label = formatDayLabel(day) ?? day
  return (
    <div className={classes.box}>
      <TextField
        label="День"
        type="date"
        value={day}
        onChange={(event) => {
          if (isCalendarDay(event.target.value)) onDay(event.target.value)
        }}
      />
      <DayNav day={day} today={today} className={classes.nav} onDay={onDay} />
      <p className={classes.note}>{day === today ? `${label}, сегодня` : label}</p>
    </div>
  )
}

type DayNavProps = { day: string; today: string; className: string; onDay: (day: string) => void }

function DayNav({ day, today, className, onDay }: DayNavProps) {
  return (
    <div className={className}>
      <Button variant="quiet" onClick={() => onDay(addDays(day, -1))}>
        Предыдущий день
      </Button>
      {day !== today ? (
        <Button variant="quiet" onClick={() => onDay(today)}>
          Сегодня
        </Button>
      ) : null}
      <Button variant="quiet" onClick={() => onDay(addDays(day, 1))}>
        Следующий день
      </Button>
    </div>
  )
}

type DayFieldProps = {
  label: string
  value: string | null
  hint?: string
  error?: string
  onDay: (day: string) => void
}

/** A date input that only reports complete calendar days. */
export function DayField({ label, value, hint, error, onDay }: DayFieldProps) {
  return (
    <TextField
      label={label}
      type="date"
      value={value ?? ''}
      hint={hint}
      error={error}
      onChange={(event) => {
        if (isCalendarDay(event.target.value)) onDay(event.target.value)
      }}
    />
  )
}
