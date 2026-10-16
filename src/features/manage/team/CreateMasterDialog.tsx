import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm, type UseFormReturn } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { personnelApi } from '@/api/personnel.ts'
import { zodResolver } from '@/auth/zodResolver.ts'
import { applyFieldNotice } from '@/features/entry/form.ts'
import {
  masterEmail,
  masterEmailHint,
  profileSchema,
  teamSaveFailure,
  type ProfileValues,
} from '@/features/manage/teamForm.ts'
import { BusyButton } from '@/ui/BusyButton.tsx'
import { Button } from '@/ui/Button.tsx'
import { Dialog } from '@/ui/Dialog.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { FormAreaField, FormTextField } from '@/ui/FormFields.tsx'
import { useGuardedSubmit } from '@/ui/useGuardedSubmit.ts'

type MasterForm = UseFormReturn<ProfileValues>

/**
 * Creates the master once (a retry after a failed bio save reuses it), saves the bio,
 * refreshes the lists and opens the new master's page.
 */
function useEnsureCreated(organizationId: string) {
  const queryClient = useQueryClient()
  const [createdId, setCreatedId] = useState<string | null>(null)
  async function ensureCreated(name: string, email: string | null): Promise<string> {
    if (createdId) return createdId
    const body = { organization_id: organizationId, name, service_ids: [], email }
    const created = await personnelApi.create(body, { auth: true })
    setCreatedId(created.id)
    queryClient.setQueryData(['personnel', created.id], created)
    return created.id
  }
  return { createdId, ensureCreated }
}

function useCreateMaster(organizationId: string) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { createdId, ensureCreated } = useEnsureCreated(organizationId)
  async function create(values: ProfileValues) {
    const personId = await ensureCreated(values.name, masterEmail(values.email))
    if (values.bio !== '') {
      const saved = await personnelApi.update(personId, { bio: values.bio }, { auth: true })
      if (saved) queryClient.setQueryData(['personnel', personId], saved)
    }
    await queryClient.invalidateQueries({ queryKey: ['personnel'] })
    await queryClient.invalidateQueries({ queryKey: ['storefront', 'personnel'] })
    navigate(`/manage/team/${personId}`)
  }
  return { createdId, create }
}

function useMasterDialog(organizationId: string) {
  const [banner, setBanner] = useState<string | null>(null)
  const form = useForm<ProfileValues>({ resolver: zodResolver(profileSchema), defaultValues: { name: '', bio: '', email: '' } })
  const { createdId, create } = useCreateMaster(organizationId)
  async function save(values: ProfileValues) {
    if (!organizationId) return setBanner('Организация не найдена')
    setBanner(null)
    try {
      await create(values)
    } catch (error) {
      const failure = teamSaveFailure(error, false)
      if (failure.kind === 'fields' && applyFieldNotice(form, failure.fields)) return
      setBanner(failure.kind === 'fields' ? 'Проверьте поля формы' : failure.text)
    }
  }
  return { form, banner, createdId, onSubmit: useGuardedSubmit(form, save) }
}

export function CreateMasterDialog({ organizationId, onClose }: { organizationId: string; onClose: () => void }) {
  const dialog = useMasterDialog(organizationId)
  const pending = dialog.form.formState.isSubmitting
  return (
    <Dialog title="Новый мастер" pending={pending} onClose={onClose}>
      <form noValidate onSubmit={dialog.onSubmit}>
        {dialog.banner ? <ErrorMessage>{dialog.banner}</ErrorMessage> : null}
        {dialog.createdId ? (
          <p className="manage__note">Мастер уже создан. Сохраняем текст о нём и открываем карточку.</p>
        ) : null}
        <MasterFields form={dialog.form} nameLocked={pending || dialog.createdId !== null} />
        <DialogActions pending={pending} onClose={onClose} />
      </form>
    </Dialog>
  )
}

function DialogActions({ pending, onClose }: { pending: boolean; onClose: () => void }) {
  return (
    <div className="dialog__actions">
      <BusyButton type="submit" variant="primary" pending={pending} busyLabel="Добавляем…">
        Добавить
      </BusyButton>
      <Button variant="quiet" disabled={pending} onClick={onClose}>
        Отмена
      </Button>
    </div>
  )
}

/** Name and e-mail cannot change once the master exists; only the bio is still saved. */
function MasterFields({ form, nameLocked }: { form: MasterForm; nameLocked: boolean }) {
  return (
    <>
      <FormTextField form={form} name="name" label="Имя" autoComplete="off" maxLength={200} disabled={nameLocked} />
      <FormTextField
        form={form}
        name="email"
        type="email"
        label="Почта мастера"
        hint={masterEmailHint}
        autoComplete="off"
        maxLength={320}
        disabled={nameLocked}
      />
      <FormAreaField
        form={form}
        name="bio"
        label="О мастере"
        hint="Необязательно. На витрине этот текст виден гостям."
        maxLength={2000}
      />
    </>
  )
}
