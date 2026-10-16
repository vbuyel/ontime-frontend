import type { Personnel } from '@/api/types.ts'
import { Pick, PickMeta, StepLoading, StepRetry, type Loaded } from '@/features/booking/steps/common.tsx'
import { EmptyState } from '@/ui/EmptyState.tsx'

export function PathStep({ onService, onMaster }: { onService: () => void; onMaster: () => void }) {
  return (
    <div className="book__list">
      <Pick title="С услуги" meta={<PickMeta>Сначала услуга, затем мастер</PickMeta>} onClick={onService} />
      <Pick title="С мастера" meta={<PickMeta>Сначала мастер, затем его услуга</PickMeta>} onClick={onMaster} />
    </div>
  )
}

type MasterStepProps = { masters: Loaded<Personnel[]>; onPick: (person: Personnel) => void }

export function MasterStep({ masters, onPick }: MasterStepProps) {
  if (masters.loading) return <StepLoading />
  if (masters.error) return <StepRetry error={masters.error} onRetry={masters.onRetry} />
  if (masters.data.length === 0) {
    return <EmptyState title="Нет мастера для этой услуги" text="Услугу ещё не закрепили за мастером." />
  }
  return (
    <div className="book__list">
      {masters.data.map((person) => (
        <Pick key={person.id} title={person.name} onClick={() => onPick(person)} />
      ))}
    </div>
  )
}
