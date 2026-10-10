import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { deleteOrganization, getOrganization, updateMyOrganization } from '@/api/organizations.ts'
import type { Organization } from '@/api/types.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { forgetLocalSession, omitNextReturn } from '@/auth/session.ts'
import { zodResolver } from '@/auth/zodResolver.ts'
import { applyFieldNotice, bannerFrom, timeZoneOptions, useCountdown, type Banner } from '@/features/entry/form.ts'
import { slotStepOptions } from '@/features/settings/copy.ts'
import { rememberAccountNotice } from '@/features/settings/notice.ts'
import { addressFieldAliases } from '@/features/settings/addressForm.ts'
import {
  archiveFailure,
  organizationChanges,
  organizationFailure,
  organizationReady,
  organizationSchema,
  organizationValues,
  type OrganizationValues,
} from '@/features/settings/organizationForm.ts'
import { errorText } from '@/features/visits/useVisitFacts.ts'
import { Button } from '@/ui/Button.tsx'
import { Dialog } from '@/ui/Dialog.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { SelectField } from '@/ui/SelectField.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import { TextField } from '@/ui/TextField.tsx'

export function OrganizationPanel() {
  const auth = useAuth()
  const organizationId = auth.user?.organization_id ?? ''
  const organization = useQuery({
    queryKey: ['organization', organizationId],
    enabled: organizationId !== '',
    retry: false,
    staleTime: 60_000,
    queryFn: ({ signal }) => getOrganization(organizationId, { signal }),
  })

  if (organizationId === '') {
    return (
      <div className="settings__panel">
        <ErrorMessage>Организация не найдена</ErrorMessage>
      </div>
    )
  }

  if (organization.isPending) {
    return (
      <div className="settings__panel" aria-busy="true">
        <Skeleton height={44} />
        <Skeleton height={44} />
        <Skeleton height={44} />
        <Skeleton width={160} height={44} />
      </div>
    )
  }

  if (organization.isError) {
    return (
      <div className="settings__panel">
        <ErrorMessage>{errorText(organization.error)}</ErrorMessage>
        <Button variant="normal" onClick={() => void organization.refetch()}>
          Повторить
        </Button>
      </div>
    )
  }

  if (!organization.data || !organizationReady(organization.data)) {
    return (
      <div className="settings__panel">
        <ErrorMessage>Сервер вернул непонятный ответ</ErrorMessage>
        <Button variant="normal" onClick={() => void organization.refetch()}>
          Повторить
        </Button>
      </div>
    )
  }

  return <OrganizationForm organization={organization.data} />
}

function OrganizationForm({ organization }: { organization: Organization }) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const zones = useMemo(() => timeZoneOptions(organization.timezone), [organization.timezone])
  const [banner, setBanner] = useState<Banner | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const [confirmArchive, setConfirmArchive] = useState(false)
  const [archivePending, setArchivePending] = useState(false)
  const [archiveError, setArchiveError] = useState<string | null>(null)
  const wait = useCountdown(banner?.kind === 'rate' ? banner.until : null)
  const paused = wait > 0

  const form = useForm<OrganizationValues>({
    resolver: zodResolver(organizationSchema),
    defaultValues: organizationValues(organization),
  })

  const pending = form.formState.isSubmitting
  const busy = pending || archivePending

  async function onSubmit(values: OrganizationValues) {
    if (paused || archivePending) return
    setBanner(null)
    setSaved(null)
    const changes = organizationChanges(organization, values)
    if (!changes) {
      setBanner({ kind: 'text', text: 'Измените данные организации' })
      return
    }
    try {
      const savedOrganization = await updateMyOrganization(changes, { auth: true })
      const next = savedOrganization && organizationReady(savedOrganization) ? savedOrganization : null
      if (!next) {
        setBanner({ kind: 'text', text: 'Сервер вернул непонятный ответ' })
        return
      }
      queryClient.setQueryData(['organization', next.id], next)
      queryClient.setQueryData(['storefront', 'organization', next.id], next)
      if (changes.slot_step_minutes !== undefined) {
        void queryClient.invalidateQueries({ queryKey: ['availability'] })
      }
      form.reset(organizationValues(next))
      setSaved(changes.slot_step_minutes !== undefined ? 'Сохранено. Новый шаг слота действует в сетке записи.' : 'Сохранено.')
    } catch (error) {
      const failure = organizationFailure(error)
      if (failure.kind === 'fields') {
        const assigned = applyFieldNotice(form, failure.fields, addressFieldAliases)
        if (!assigned) setBanner({ kind: 'text', text: 'Запрос не выполнен' })
        return
      }
      const nextBanner = bannerFrom(failure)
      setBanner(nextBanner ?? { kind: 'text', text: 'Запрос не выполнен' })
    }
  }

  async function onArchive() {
    if (archivePending) return
    setArchivePending(true)
    setArchiveError(null)
    try {
      await deleteOrganization(organization.id, { auth: true })
    } catch (error) {
      setArchiveError(archiveFailure(error))
      setArchivePending(false)
      return
    }
    omitNextReturn()
    rememberAccountNotice('archived')
    forgetLocalSession()
    navigate('/login', { replace: true, state: { notice: 'archived' } })
  }

  return (
    <div className="settings__panel">
      <form className="settings__form" noValidate onSubmit={form.handleSubmit(onSubmit)}>
        {banner?.kind === 'rate' ? (
          <ErrorMessage>{wait > 0 ? `Слишком много попыток. Повторите через ${wait} с.` : 'Слишком много попыток.'}</ErrorMessage>
        ) : null}
        {banner?.kind === 'text' ? <ErrorMessage>{banner.text}</ErrorMessage> : null}
        {saved ? (
          <p className="settings__note" role="status">
            {saved}
          </p>
        ) : null}
        <TextField
          label="Название"
          autoComplete="organization"
          disabled={busy}
          error={form.formState.errors.name?.message}
          {...form.register('name')}
        />
        <SelectField
          label="Часовой пояс"
          options={zones}
          hint="Время организации показывается в этом поясе"
          disabled={busy}
          error={form.formState.errors.timezone?.message}
          {...form.register('timezone')}
        />
        <SelectField
          label="Шаг слота"
          options={slotStepOptions}
          hint="Сетка записи строится с этим шагом: 5, 10, 15, 20, 30 или 60 минут."
          disabled={busy}
          error={form.formState.errors.slot_step_minutes?.message}
          {...form.register('slot_step_minutes')}
        />
        <TextField
          label="Минимальный зазор"
          inputMode="numeric"
          autoComplete="off"
          hint="Минуты до начала, раньше которых слот не предлагается."
          disabled={busy}
          error={form.formState.errors.min_lead_minutes?.message}
          {...form.register('min_lead_minutes')}
        />
        <TextField
          label="Страна"
          autoComplete="country"
          autoCapitalize="characters"
          spellCheck={false}
          hint="Адрес необязателен: страна, город, улица / проспект, дом. Очистите поля, чтобы удалить адрес"
          disabled={busy}
          error={form.formState.errors.country?.message}
          {...form.register('country')}
        />
        <TextField
          label="Город"
          autoComplete="address-level2"
          disabled={busy}
          error={form.formState.errors.city?.message}
          {...form.register('city')}
        />
        <TextField
          label="Улица / Проспект"
          autoComplete="street-address"
          disabled={busy}
          error={form.formState.errors.street?.message}
          {...form.register('street')}
        />
        <TextField
          label="Дом"
          autoComplete="off"
          disabled={busy}
          error={form.formState.errors.building?.message}
          {...form.register('building')}
        />
        <Button type="submit" variant="primary" disabled={busy || paused} aria-busy={pending || undefined}>
          {pending ? 'Сохраняем…' : 'Сохранить'}
        </Button>
      </form>

      <section className="settings__block" aria-label="Архив организации">
        <h2>Архив</h2>
        <p className="settings__note">Архивация отдельно от сохранения настроек.</p>
        <Button variant="danger" disabled={busy} onClick={() => setConfirmArchive(true)}>
          Архивировать организацию
        </Button>
      </section>

      {confirmArchive ? (
        <Dialog title="Архивировать организацию" pending={archivePending} onClose={() => setConfirmArchive(false)}>
          <p className="settings__note">Живые записи будут отменены. Входы в организацию отключатся.</p>
          {archiveError ? <ErrorMessage>{archiveError}</ErrorMessage> : null}
          <div className="dialog__actions">
            <Button type="button" variant="quiet" disabled={archivePending} onClick={() => setConfirmArchive(false)}>
              Не архивировать
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={archivePending}
              aria-busy={archivePending || undefined}
              onClick={() => void onArchive()}
            >
              {archivePending ? 'Архивируем…' : 'Архивировать организацию'}
            </Button>
          </div>
        </Dialog>
      ) : null}
    </div>
  )
}
