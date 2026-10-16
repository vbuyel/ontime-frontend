import type { ReactNode } from 'react'
import type { Personnel, Service } from '@/api/types.ts'
import type { Wizard } from '@/features/booking/book/flow.ts'
import { formatDayLabel } from '@/features/booking/time.ts'
import { Button } from '@/ui/Button.tsx'

type StepContextProps = {
  wizard: Wizard
  service: Service | undefined
  people: Personnel[] | undefined
  onService: () => void
  /** Absent when the master cannot be changed (a master books for themself). */
  onMaster?: () => void
  onDay: () => void
}

function masterName(wizard: Wizard, people: Personnel[] | undefined): string | undefined {
  const masterId = wizard.slot?.personnel_id ?? wizard.personnelId
  return masterId ? people?.find((person) => person.id === masterId)?.name.trim() : ''
}

/** The choices made so far, each with a way back to change it. */
export function StepContext({ wizard, service, people, onService, onMaster, onDay }: StepContextProps) {
  const { step } = wizard
  if (step === 'customer' || step === 'path' || step === 'pay') return null
  const master = masterName(wizard, people)
  const showMaster = Boolean(master) && step !== 'master' && (wizard.order === 'master' || step !== 'service')
  if (step === 'service' && !showMaster) return null
  const canChangeMaster = onMaster && (step === 'service' || step === 'day')
  return (
    <div className="book__context">
      {showMaster ? (
        <ContextLine label={`Мастер: ${master}`} onChange={canChangeMaster ? onMaster : undefined} />
      ) : null}
      {service && step !== 'service' ? <ContextLine label={`Услуга: ${service.name}`} onChange={onService} /> : null}
      {wizard.day && step !== 'day' ? (
        <DayLine day={wizard.day} onChange={step === 'slot' ? onDay : undefined} />
      ) : null}
    </div>
  )
}

function DayLine({ day, onChange }: { day: string; onChange?: () => void }) {
  return <ContextLine label={`День: ${formatDayLabel(day) ?? day}`} onChange={onChange} />
}

function ContextLine({ label, onChange }: { label: ReactNode; onChange?: () => void }) {
  return (
    <div className="book__note">
      {label}
      {onChange ? (
        <Button variant="quiet" onClick={onChange}>
          Изменить
        </Button>
      ) : null}
    </div>
  )
}
