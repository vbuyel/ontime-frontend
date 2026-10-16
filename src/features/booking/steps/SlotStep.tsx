import type { Personnel, Slot } from '@/api/types.ts'
import { formatClock } from '@/features/booking/time.ts'
import { Pick, PickMeta, StepLoading, StepRetry, type Loaded } from '@/features/booking/steps/common.tsx'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'

type SlotStepProps = {
  slots: Loaded<Slot[]>
  people: Loaded<Personnel[] | undefined>
  timeZone: string
  personnelId: string | null
  /** The time of the visit being moved, marked as pressed. */
  selectedStart?: string | null
  onPick: (slot: Slot) => void
}

/** Free times of the chosen master, earliest first. */
function visibleSlots(slots: Slot[], personnelId: string | null): Slot[] {
  return slots
    .filter((slot) => personnelId !== null && slot.personnel_id === personnelId)
    .sort((a, b) => a.start.localeCompare(b.start) || a.personnel_id.localeCompare(b.personnel_id))
}

export function SlotStep(props: SlotStepProps) {
  const { people } = props
  return (
    <div className="book__stack">
      {people.error ? <StepRetry error={people.error} onRetry={people.onRetry} /> : null}
      <SlotBody {...props} />
    </div>
  )
}

function SlotBody(props: SlotStepProps) {
  const { slots, people, personnelId } = props
  if (personnelId === null && !people.loading && !people.error) return <EmptyState title="Сначала выберите мастера" />
  if (slots.loading || people.loading) return <StepLoading />
  if (slots.error) return <StepRetry error={slots.error} onRetry={slots.onRetry} />
  const visible = visibleSlots(slots.data, personnelId)
  if (visible.length === 0) return <EmptyState title="В этот день нет свободного времени" />
  return (
    <div className="book__list">
      {visible.map((slot) => (
        <SlotPick key={`${slot.personnel_id}-${slot.start}`} slot={slot} {...props} />
      ))}
    </div>
  )
}

function SlotPick({ slot, people, timeZone, selectedStart = null, onPick }: SlotStepProps & { slot: Slot }) {
  const start = formatClock(slot.start, timeZone)
  const end = formatClock(slot.end, timeZone)
  const when = start && end ? `${start}–${end}` : 'Время организации неизвестно'
  const pressed = selectedStart !== null ? Date.parse(slot.start) === Date.parse(selectedStart) : undefined
  const meta = <MasterMeta slot={slot} people={people} />
  return <Pick title={when} meta={meta} pressed={pressed} onClick={() => onPick(slot)} />
}

/** The master's name; a placeholder while masters load, nothing if they failed. */
function MasterMeta({ slot, people }: { slot: Slot; people: Loaded<Personnel[] | undefined> }) {
  if (people.error) return null
  if (people.loading) return <Skeleton width={120} height={20} />
  const found = people.data?.find((person) => person.id === slot.personnel_id)?.name.trim()
  return <PickMeta>{found || 'Мастер'}</PickMeta>
}
