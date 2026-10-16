import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { personnelApi } from '@/api/personnel.ts'
import type { Personnel } from '@/api/types.ts'
import {
  deleteMasterError,
  futureMasterText,
  masterHasLiveBooking,
  teamListError,
} from '@/features/manage/teamForm.ts'
import { Button } from '@/ui/Button.tsx'
import { ConfirmDialog, DELETE_LABELS } from '@/ui/ConfirmDialog.tsx'
import { RetryBlock } from '@/ui/RetryBlock.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import { useAsyncAction } from '@/ui/useAsyncAction.ts'

function useLiveBookings(personnelId: string) {
  return useQuery({
    queryKey: ['bookings', 'personnel-live', personnelId],
    retry: false,
    queryFn: ({ signal }) => masterHasLiveBooking(personnelId, signal),
  })
}

/** After deletion: drop the master's cache and go back to the team list. */
function useLeaveDeleted(personnelId: string) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  return () => {
    queryClient.removeQueries({ queryKey: ['personnel', personnelId] })
    void queryClient.invalidateQueries({ queryKey: ['personnel'] })
    void queryClient.invalidateQueries({ queryKey: ['storefront', 'personnel'] })
    navigate('/manage/team')
  }
}

/** The confirmation dialog, and whether the server refused because of live bookings. */
function useConfirmState() {
  const [confirming, setConfirming] = useState(false)
  const [refused, setRefused] = useState(false)
  function refuse() {
    setConfirming(false)
    setRefused(true)
  }
  return { confirming, setConfirming, refused, refuse }
}

export function DeleteMaster({ person }: { person: Personnel }) {
  const { confirming, setConfirming, refused, refuse } = useConfirmState()
  const future = useLiveBookings(person.id)
  const blocked = future.data === true || refused
  return (
    <section className="manage__section" aria-labelledby="team-delete">
      <h2 id="team-delete">Удаление</h2>
      <LiveBookingsCheck future={future} />
      {future.isPending ? null : <DeleteButton blocked={blocked} onClick={() => setConfirming(true)} />}
      <DeleteHint blocked={blocked} />
      {confirming ? (
        <DeleteMasterDialog person={person} onClose={() => setConfirming(false)} onRefused={refuse} />
      ) : null}
    </section>
  )
}

function LiveBookingsCheck({ future }: { future: ReturnType<typeof useLiveBookings> }) {
  if (future.isPending) return <Skeleton height={44} width="160px" />
  if (!future.isError) return null
  return (
    <RetryBlock
      className="manage__list"
      message={teamListError(future.error, 'Не удалось проверить записи')}
      onRetry={() => void future.refetch()}
    />
  )
}

function DeleteButton({ blocked, onClick }: { blocked: boolean; onClick: () => void }) {
  if (blocked) {
    return (
      <Button variant="danger" disabled aria-describedby="team-delete-block">
        Удалить
      </Button>
    )
  }
  return (
    <Button variant="danger" onClick={onClick}>
      Удалить
    </Button>
  )
}

function DeleteHint({ blocked }: { blocked: boolean }) {
  if (!blocked) return <p className="manage__note">Удаление отключает вход мастера. Прошедшие визиты остаются.</p>
  return (
    <p className="manage__lock" id="team-delete-block">
      {futureMasterText}
    </p>
  )
}

type DeleteMasterDialogProps = {
  person: Personnel
  onClose: () => void
  onRefused: () => void
}

/** A master already gone counts as deleted; one with live bookings is refused. */
function useRemoveMaster({ person, onRefused }: DeleteMasterDialogProps) {
  const onDeleted = useLeaveDeleted(person.id)
  const action = useAsyncAction((failure) => deleteMasterError(failure).text)
  const remove = () => action.run(async () => {
    try {
      await personnelApi.remove(person.id, { auth: true })
    } catch (failure) {
      const result = deleteMasterError(failure)
      if (result.active) return onRefused()
      if (!result.gone) throw failure
    }
    onDeleted()
  })
  return { ...action, remove }
}

function DeleteMasterDialog(props: DeleteMasterDialogProps) {
  const { remove, ...action } = useRemoveMaster(props)
  return (
    <ConfirmDialog
      title="Удалить мастера"
      action={action}
      {...DELETE_LABELS}
      onConfirm={() => void remove()}
      onClose={props.onClose}
    >
      <p className="manage__note">
        Удалить мастера {props.person.name}? Вход в приложение отключится. Прошедшие визиты останутся.
      </p>
    </ConfirmDialog>
  )
}
