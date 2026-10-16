import { useState, type ReactNode } from 'react'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { CreateMasterDialog } from '@/features/manage/team/CreateMasterDialog.tsx'
import { TeamList } from '@/features/manage/team/TeamList.tsx'
import { useTeam, type Team } from '@/features/manage/team/useTeam.ts'
import { teamListError } from '@/features/manage/teamForm.ts'
import { Button } from '@/ui/Button.tsx'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { LoadingBlock } from '@/ui/LoadingBlock.tsx'
import { RetryBlock } from '@/ui/RetryBlock.tsx'
import './manage.css'

export function TeamPage() {
  const organizationId = useAuth().user?.organization_id ?? ''
  const team = useTeam(organizationId)
  const [creating, setCreating] = useState(false)
  const newMaster = <NewMasterButton disabled={!organizationId} onClick={() => setCreating(true)} />
  return (
    <div className="manage">
      <h1>Команда</h1>
      {organizationId ? null : <ErrorMessage>Организация не найдена</ErrorMessage>}
      {team.loadedEmpty ? null : newMaster}
      <TeamState team={team} newMaster={newMaster} />
      {creating ? <CreateMasterDialog organizationId={organizationId} onClose={() => setCreating(false)} /> : null}
    </div>
  )
}

function NewMasterButton({ disabled, onClick }: { disabled: boolean; onClick: () => void }) {
  return (
    <Button variant="primary" disabled={disabled} onClick={onClick}>
      Новый мастер
    </Button>
  )
}

function TeamState({ team, newMaster }: { team: Team; newMaster: ReactNode }) {
  const { people, items } = team
  if (team.organizationId !== '' && people.isPending) return <LoadingBlock className="manage__list" bars={[96, 96]} />
  if ((people.isError && !people.data) || items === null) {
    const message = people.isError && !people.data
      ? teamListError(people.error, 'Не удалось загрузить команду')
      : 'Сервер вернул непонятный ответ'
    return <RetryBlock className="manage__list" message={message} onRetry={() => void people.refetch()} />
  }
  if (items.length === 0) {
    const text = 'Добавьте мастера, затем назначьте услуги и неделю.'
    return <EmptyState title="Пока нет мастеров" text={text} action={newMaster} />
  }
  return <TeamList team={team} items={items} />
}
