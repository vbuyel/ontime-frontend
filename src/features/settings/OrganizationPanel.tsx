import type { Organization } from '@/api/types.ts'
import { useOwnOrganization } from '@/features/common/useOrganization.ts'
import { FormNotice, SaveButton } from '@/features/settings/FormNotice.tsx'
import { ArchiveSection, useArchive } from '@/features/settings/organization/ArchiveSection.tsx'
import { AddressFields, ScheduleFields } from '@/features/settings/organization/OrganizationFields.tsx'
import {
  useOrganizationForm,
  type OrganizationFormState,
} from '@/features/settings/organization/useOrganizationForm.ts'
import { organizationReady } from '@/features/settings/organizationForm.ts'
import { errorText } from '@/features/visits/useVisitFacts.ts'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { RetryBlock } from '@/ui/RetryBlock.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'

export function OrganizationPanel() {
  const { organizationId, organization } = useOwnOrganization()
  if (organizationId === '') {
    return (
      <div className="settings__panel">
        <ErrorMessage>Организация не найдена</ErrorMessage>
      </div>
    )
  }
  if (organization.isPending) return <PanelLoading />
  const retry = () => void organization.refetch()
  if (organization.isError) return <PanelRetry message={errorText(organization.error)} onRetry={retry} />
  if (!organization.data || !organizationReady(organization.data)) {
    return <PanelRetry message="Сервер вернул непонятный ответ" onRetry={retry} />
  }
  return <OrganizationForm organization={organization.data} />
}

function PanelRetry({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="settings__panel">
      <RetryBlock message={message} onRetry={onRetry} />
    </div>
  )
}

function PanelLoading() {
  return (
    <div className="settings__panel" aria-busy="true">
      <Skeleton height={44} />
      <Skeleton height={44} />
      <Skeleton height={44} />
      <Skeleton width={160} height={44} />
    </div>
  )
}

function OrganizationForm({ organization }: { organization: Organization }) {
  const archive = useArchive(organization.id)
  const state = useOrganizationForm(organization, archive.action.pending)
  const pending = state.form.formState.isSubmitting
  const busy = pending || archive.action.pending
  return (
    <div className="settings__panel">
      <SettingsForm state={state} busy={busy} />
      <ArchiveSection archive={archive} busy={busy} />
    </div>
  )
}

function SettingsForm({ state, busy }: { state: OrganizationFormState; busy: boolean }) {
  const pending = state.form.formState.isSubmitting
  return (
    <form className="settings__form" noValidate onSubmit={state.onSubmit}>
      <FormNotice banner={state.notice.banner} wait={state.notice.wait} />
      {state.saved ? (
        <p className="settings__note" role="status">
          {state.saved}
        </p>
      ) : null}
      <ScheduleFields form={state.form} busy={busy} zones={state.zones} />
      <AddressFields form={state.form} busy={busy} />
      <SaveButton pending={pending} disabled={busy || state.notice.paused} />
    </form>
  )
}
