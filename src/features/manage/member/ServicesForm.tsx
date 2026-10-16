import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { personnelApi } from '@/api/personnel.ts'
import type { Personnel, Service } from '@/api/types.ts'
import { NoticeLines, useNotice, useNoticedSave } from '@/features/manage/member/useNotice.tsx'
import { loadOrganizationPersonnel } from '@/features/manage/serviceForm.ts'
import {
  loadOrganizationServices,
  otherMasterNames,
  sameIds,
  serviceOwnerNote,
  teamListError,
  teamSaveFailure,
} from '@/features/manage/teamForm.ts'
import { BusyButton } from '@/ui/BusyButton.tsx'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { RetryBlock } from '@/ui/RetryBlock.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'

function useServiceSources() {
  const catalog = useQuery({
    queryKey: ['services', 'catalog'],
    retry: false,
    queryFn: ({ signal }) => loadOrganizationServices(signal),
  })
  const people = useQuery({
    queryKey: ['personnel', 'organization', 'all'],
    retry: false,
    queryFn: ({ signal }) => loadOrganizationPersonnel(signal),
  })
  return { catalog, people }
}

type Sources = ReturnType<typeof useServiceSources>

/**
 * The ids to store: ticked services that are this master's or nobody's, plus services
 * hidden from the catalog (they stay untouched).
 */
function nextServiceIds(person: Personnel, checked: Set<string>, catalogIds: Set<string>, owners: Personnel[]) {
  const current = person.service_ids ?? []
  const chosen = [...checked].filter((id) => {
    return current.includes(id) || otherMasterNames(id, person.id, owners).length === 0
  })
  const hidden = current.filter((id) => !catalogIds.has(id))
  return [...chosen, ...hidden]
}

function usePersistServices(person: Personnel) {
  const queryClient = useQueryClient()
  return async (ids: string[]) => {
    const updated = await personnelApi.replaceServices(person.id, ids, { auth: true })
    queryClient.setQueryData(['personnel', person.id], updated)
    void queryClient.invalidateQueries({ queryKey: ['personnel'] })
    void queryClient.invalidateQueries({ queryKey: ['storefront', 'personnel'] })
    void queryClient.invalidateQueries({ queryKey: ['availability'] })
  }
}

function useServiceDraft(person: Personnel, sources: Sources) {
  const [draft, setDraft] = useState<string[] | null>(null)
  const services = sources.catalog.data ?? []
  const catalogIds = new Set(services.map((service) => service.id))
  const savedVisible = (person.service_ids ?? []).filter((id) => catalogIds.has(id))
  const checked = new Set(draft ?? savedVisible)
  const ids = () => nextServiceIds(person, checked, catalogIds, sources.people.data ?? [])
  const toggle = (serviceId: string) => setDraft(toggled(checked, serviceId))
  return { services, checked, setDraft, ids, toggle }
}

function servicesSaveError(error: unknown): string {
  const failure = teamSaveFailure(error, true)
  return failure.kind === 'fields' ? 'Проверьте услуги' : failure.text
}

type Draft = ReturnType<typeof useServiceDraft>

function useSaveServices(person: Personnel, draft: Draft, ready: boolean) {
  const notice = useNotice()
  const saving = useNoticedSave(notice, servicesSaveError)
  const persist = usePersistServices(person)
  async function save() {
    if (saving.pending || !ready) return
    const next = draft.ids()
    if (sameIds(next, person.service_ids ?? [])) return notice.tell('Набор услуг не изменился')
    await saving.save(async () => {
      await persist(next)
      draft.setDraft(null)
      return 'Услуги сохранены'
    })
  }
  return { notice, pending: saving.pending, save }
}

function useServicesEditor(person: Personnel, sources: Sources) {
  const draft = useServiceDraft(person, sources)
  const ready = sources.catalog.isSuccess && sources.people.isSuccess
  const saving = useSaveServices(person, draft, ready)
  function toggle(serviceId: string) {
    draft.toggle(serviceId)
    saving.notice.clear()
  }
  return { ...draft, ...saving, ready, toggle }
}

function toggled(checked: Set<string>, serviceId: string): string[] {
  const next = new Set(checked)
  if (next.has(serviceId)) next.delete(serviceId)
  else next.add(serviceId)
  return [...next]
}

type Editor = ReturnType<typeof useServicesEditor>

export function ServicesForm({ person }: { person: Personnel }) {
  const sources = useServiceSources()
  const editor = useServicesEditor(person, sources)
  return (
    <section className="manage__section" aria-labelledby="team-services">
      <h2 id="team-services">Услуги</h2>
      <p className="manage__note">У услуги один мастер. Чужую услугу отсюда не переназначить.</p>
      <SourcesState sources={sources} />
      {editor.ready ? <ServicesBody person={person} editor={editor} people={sources.people.data ?? []} /> : null}
    </section>
  )
}

function SourcesState({ sources }: { sources: Sources }) {
  const { catalog, people } = sources
  return (
    <>
      {catalog.isPending || people.isPending ? (
        <div className="manage__list" aria-busy="true" aria-label="Загружаем">
          <Skeleton height={44} />
          <Skeleton height={44} />
        </div>
      ) : null}
      <SourceError query={catalog} text="Не удалось загрузить услуги" />
      <SourceError query={people} text="Не удалось загрузить мастеров" />
    </>
  )
}

function SourceError({ query, text }: { query: Sources['catalog'] | Sources['people']; text: string }) {
  if (!query.isError) return null
  return (
    <RetryBlock
      className="manage__list"
      message={teamListError(query.error, text)}
      onRetry={() => void query.refetch()}
    />
  )
}

type ServicesBodyProps = { person: Personnel; editor: Editor; people: Personnel[] }

function ServicesBody({ person, editor, people }: ServicesBodyProps) {
  if (editor.services.length === 0) {
    return <EmptyState title="В прайсе нет услуг" text="Назначить мастеру пока нечего." />
  }
  return (
    <>
      <NoticeLines notice={editor.notice} />
      <fieldset className="manage__checks" disabled={editor.pending}>
        <legend className="field__label">Что делает этот мастер</legend>
        <ServiceChoices person={person} editor={editor} people={people} />
      </fieldset>
      <BusyButton variant="primary" pending={editor.pending} busyLabel="Сохраняем…" onClick={() => void editor.save()}>
        Сохранить услуги
      </BusyButton>
    </>
  )
}

function ServiceChoices({ person, editor, people }: ServicesBodyProps) {
  return editor.services.map((service) => (
    <ServiceChoice
      key={service.id}
      service={service}
      personnelId={person.id}
      mine={(person.service_ids ?? []).includes(service.id)}
      people={people}
      checked={editor.checked.has(service.id)}
      onToggle={() => editor.toggle(service.id)}
    />
  ))
}

type ServiceChoiceProps = {
  service: Service
  personnelId: string
  mine: boolean
  people: Personnel[]
  checked: boolean
  onToggle: () => void
}

/** A service owned by another master is shown locked and unticked. */
function ServiceChoice({ service, personnelId, mine, people, checked, onToggle }: ServiceChoiceProps) {
  const others = otherMasterNames(service.id, personnelId, people)
  const locked = !mine && others.length > 0
  const notes = [locked ? serviceOwnerNote(others) : '', service.active ? '' : 'выключена'].filter(Boolean)
  return (
    <label className={locked ? 'manage__check manage__check--locked' : 'manage__check'}>
      <input
        type="checkbox"
        checked={mine ? checked : locked ? false : checked}
        disabled={locked}
        onChange={onToggle}
      />
      <span>
        {service.name}
        {notes.length > 0 ? <span className="manage__check-note"> — {notes.join(', ')}</span> : null}
      </span>
    </label>
  )
}
