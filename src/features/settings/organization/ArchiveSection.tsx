import { useState } from 'react'
import { organizationsApi } from '@/api/organizations.ts'
import { useLeaveToLogin } from '@/features/settings/notice.ts'
import { archiveFailure } from '@/features/settings/organizationForm.ts'
import { Button } from '@/ui/Button.tsx'
import { ConfirmDialog } from '@/ui/ConfirmDialog.tsx'
import { useAsyncAction } from '@/ui/useAsyncAction.ts'

const LABELS = {
  confirmLabel: 'Архивировать организацию',
  busyLabel: 'Архивируем…',
  cancelLabel: 'Не архивировать',
}

/** Archiving ends every session of the organization, this one included. */
export function useArchive(organizationId: string) {
  const leave = useLeaveToLogin()
  const [confirming, setConfirming] = useState(false)
  const action = useAsyncAction(archiveFailure)
  const archive = () =>
    action.run(async () => {
      await organizationsApi.remove(organizationId, { auth: true })
      leave('archived')
    })
  return { confirming, setConfirming, action, archive }
}

type Archive = ReturnType<typeof useArchive>

export function ArchiveSection({ archive, busy }: { archive: Archive; busy: boolean }) {
  return (
    <>
      <section className="settings__block" aria-label="Архив организации">
        <h2>Архив</h2>
        <p className="settings__note">Архивация отдельно от сохранения настроек.</p>
        <Button variant="danger" disabled={busy} onClick={() => archive.setConfirming(true)}>
          Архивировать организацию
        </Button>
      </section>
      {archive.confirming ? <ArchiveDialog archive={archive} /> : null}
    </>
  )
}

function ArchiveDialog({ archive }: { archive: Archive }) {
  return (
    <ConfirmDialog
      title="Архивировать организацию"
      action={archive.action}
      {...LABELS}
      onConfirm={() => void archive.archive()}
      onClose={() => archive.setConfirming(false)}
      cancelFirst
    >
      <p className="settings__note">Живые записи будут отменены. Входы в организацию отключатся.</p>
    </ConfirmDialog>
  )
}
