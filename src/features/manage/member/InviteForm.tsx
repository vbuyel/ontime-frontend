import { useState } from 'react'
import { useForm, type UseFormReturn } from 'react-hook-form'
import { organizationsApi } from '@/api/organizations.ts'
import type { Personnel } from '@/api/types.ts'
import { zodResolver } from '@/auth/zodResolver.ts'
import { applyFieldNotice } from '@/features/entry/form.ts'
import {
  clearPendingInvite,
  emailTakenText,
  inviteSchema,
  readPendingInvite,
  teamSaveFailure,
  writePendingInvite,
  type InviteValues,
  type PendingInvite,
} from '@/features/manage/teamForm.ts'
import { formatVisitMoment } from '@/features/visits/format.ts'
import { BusyButton } from '@/ui/BusyButton.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { FormTextField } from '@/ui/FormFields.tsx'
import { useGuardedSubmit } from '@/ui/useGuardedSubmit.ts'

/** The last invitation sent to this master, remembered in this browser until accepted. */
function usePendingInvite(personnelId: string) {
  const [invite, setInvite] = useState<PendingInvite | null>(() => readPendingInvite(personnelId))
  function remember(next: PendingInvite) {
    writePendingInvite(personnelId, next)
    setInvite(next)
  }
  function forget() {
    clearPendingInvite(personnelId)
    setInvite(null)
  }
  return { invite, remember, forget }
}

type InviteForm = UseFormReturn<InviteValues>
type PendingInviteState = ReturnType<typeof usePendingInvite>

function useSendInvite(person: Personnel, form: InviteForm, pendingInvite: PendingInviteState) {
  return async (values: InviteValues) => {
    const body = { email: values.email, personnel_id: person.id }
    const invitation = await organizationsApi.inviteStaff(person.organization_id, body, { auth: true })
    pendingInvite.remember({ email: invitation.email, expiresAt: invitation.expires_at })
    form.reset({ email: '' })
  }
}

/** An address already taken also means the remembered invitation to it is gone. */
function takeFieldErrors(
  form: InviteForm,
  pendingInvite: PendingInviteState,
  fields: Record<string, string>,
  email: string,
): boolean {
  const taken = fields.email === emailTakenText
  if (taken && pendingInvite.invite?.email === email) pendingInvite.forget()
  return applyFieldNotice(form, fields)
}

function useInviteForm(person: Personnel) {
  const pendingInvite = usePendingInvite(person.id)
  const [banner, setBanner] = useState<string | null>(null)
  const form = useForm<InviteValues>({ resolver: zodResolver(inviteSchema), defaultValues: { email: '' } })
  const sendInvite = useSendInvite(person, form, pendingInvite)
  async function send(values: InviteValues) {
    setBanner(null)
    try {
      await sendInvite(values)
    } catch (error) {
      const failure = teamSaveFailure(error, false)
      if (failure.kind === 'fields' && takeFieldErrors(form, pendingInvite, failure.fields, values.email)) return
      setBanner(failure.kind === 'fields' ? 'Проверьте почту' : failure.text)
    }
  }
  return { form, banner, invite: pendingInvite.invite, onSubmit: useGuardedSubmit(form, send) }
}

type InviteFormProps = { person: Personnel; timeZone: string | undefined }

export function InviteForm({ person, timeZone }: InviteFormProps) {
  const { form, banner, invite, onSubmit } = useInviteForm(person)
  return (
    <section className="manage__section" aria-labelledby="team-invite">
      <h2 id="team-invite">Пригласить в приложение</h2>
      <p className="manage__note">
        Письмо ведёт на принятие приглашения. Пока мастер его не принял, входа в приложение нет.
      </p>
      {invite ? <PendingInviteLine invite={invite} timeZone={timeZone} /> : null}
      <form className="manage__form" noValidate onSubmit={onSubmit}>
        {banner ? <ErrorMessage>{banner}</ErrorMessage> : null}
        <FormTextField form={form} name="email" label="Почта" type="email" autoComplete="email" />
        <BusyButton type="submit" variant="primary" pending={form.formState.isSubmitting} busyLabel="Отправляем…">
          Пригласить в приложение
        </BusyButton>
      </form>
    </section>
  )
}

function PendingInviteLine({ invite, timeZone }: { invite: PendingInvite; timeZone: string | undefined }) {
  const until = timeZone ? formatVisitMoment(invite.expiresAt, timeZone) : null
  return (
    <p className="manage__lock">
      Приглашение на {invite.email} ещё не принято.
      {until ? ` Ссылка действует до ${until}.` : ''}
    </p>
  )
}
