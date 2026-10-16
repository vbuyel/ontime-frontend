import type { ReactNode } from 'react'
import { DeleteServiceDialog } from '@/features/manage/services/DeleteServiceDialog.tsx'
import { ServiceDialog } from '@/features/manage/services/ServiceDialog.tsx'
import { ServiceResults } from '@/features/manage/services/ServiceList.tsx'
import { useServicesPage, type ServicesPageState } from '@/features/manage/services/useServicesPage.ts'
import { ServiceFindBar } from '@/features/storefront/ServiceFindBar.tsx'
import { Button } from '@/ui/Button.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { RetryBlock } from '@/ui/RetryBlock.tsx'
import { Switch } from '@/ui/Switch.tsx'
import './manage.css'

export function ServicesPage() {
  const page = useServicesPage()
  const { personnel, error } = page.people
  const newService = (
    <Button variant="primary" disabled={!page.organizationId} onClick={() => page.dialogs.setCreating(true)}>
      Новая услуга
    </Button>
  )
  return (
    <div className="manage">
      <h1>Услуги</h1>
      {page.organizationId ? null : <ErrorMessage>Организация не найдена</ErrorMessage>}
      <Toolbar page={page} newService={page.loadedEmpty ? null : newService} />
      {error ? <RetryBlock className="manage__list" message={error} onRetry={() => void personnel.refetch()} /> : null}
      <ServiceResults page={page} newService={newService} />
      <ServiceDialogs page={page} />
    </div>
  )
}

function Toolbar({ page, newService }: { page: ServicesPageState; newService: ReactNode }) {
  const { search } = page
  return (
    <div className="manage__toolbar">
      <ServiceFindBar
        className="manage__find"
        query={search.draft}
        onQuery={search.setDraft}
        {...search.filters}
        onApply={({ durationMax, priceMax, sort }) => search.setFilters({ durationMax, priceMax, sort })}
      />
      <Switch label="Только активные" checked={search.onlyActive} onCheckedChange={search.setOnlyActive} />
      {newService}
    </div>
  )
}

/** What both the new-service and the edit dialog need from the page. */
function dialogInput({ people, organizationId }: ServicesPageState) {
  return {
    people: people.people,
    peoplePending: people.personnel.isPending,
    peopleError: people.error,
    organizationId,
    onRetryPeople: () => void people.personnel.refetch(),
  }
}

function ServiceDialogs({ page }: { page: ServicesPageState }) {
  const { dialogs } = page
  const shared = dialogInput(page)
  const closeNew = () => dialogs.setCreating(false)
  const closeEdit = () => dialogs.setEditing(null)
  const closeRemove = () => dialogs.setRemoving(null)
  const editing = dialogs.editing
  const removing = dialogs.removing
  return (
    <>
      {dialogs.creating ? <ServiceDialog service={null} {...shared} onClose={closeNew} onSaved={closeNew} /> : null}
      {editing ? <ServiceDialog service={editing} {...shared} onClose={closeEdit} onSaved={closeEdit} /> : null}
      {removing ? <DeleteServiceDialog service={removing} onClose={closeRemove} onDeleted={closeRemove} /> : null}
    </>
  )
}
