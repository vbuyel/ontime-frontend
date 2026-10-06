import { useInfiniteQuery, useQuery, useQueryClient, type InfiniteData, type UseInfiniteQueryResult } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router'
import type { Page } from '@/api/http.ts'
import { createPersonnel, listPersonnel, updatePersonnel } from '@/api/personnel.ts'
import type { Personnel, Service } from '@/api/types.ts'
import { zodResolver } from '@/auth/zodResolver.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { applyFieldNotice } from '@/features/entry/form.ts'
import { AreaField } from '@/features/manage/AreaField.tsx'
import { formatRating } from '@/features/storefront/format.ts'
import {
  loadOrganizationServices,
  profileSchema,
  teamListError,
  teamSaveFailure,
  type ProfileValues,
} from '@/features/manage/teamForm.ts'
import { Button } from '@/ui/Button.tsx'
import { Dialog } from '@/ui/Dialog.tsx'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { ListCard } from '@/ui/ListCard.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import { TextField } from '@/ui/TextField.tsx'
import './manage.css'

const pageLimit = 50

type PersonnelPages = UseInfiniteQueryResult<InfiniteData<Page<Personnel>>, Error>

function pageItems(query: PersonnelPages): Personnel[] | null {
  const pages = query.data?.pages
  if (!pages) return []
  if (pages.some((page) => !page || !Array.isArray(page.items))) return null
  const seen = new Set<string>()
  return pages.flatMap((page) => page.items).filter((person) => {
    if (!person?.id || seen.has(person.id)) return false
    seen.add(person.id)
    return true
  })
}

function serviceLine(person: Personnel, services: Service[] | undefined, failed: boolean): string {
  const ids = person.service_ids ?? []
  if (failed) return 'Услуги не загрузились'
  if (!services) return ''
  const names = ids
    .map((id) => services.find((service) => service.id === id)?.name)
    .filter((name): name is string => Boolean(name && name.trim() !== ''))
  if (names.length === 0 && ids.length > 0) return 'Услуга недоступна'
  if (names.length === 0) return 'Услуг нет'
  return names.join(', ')
}

export function TeamPage() {
  const auth = useAuth()
  const organizationId = auth.user?.organization_id ?? ''
  const [creating, setCreating] = useState(false)

  const people = useInfiniteQuery({
    queryKey: ['personnel', 'team', organizationId],
    enabled: organizationId !== '',
    initialPageParam: null as string | null,
    retry: false,
    queryFn: ({ pageParam, signal }) =>
      listPersonnel(
        { organization_id: organizationId, cursor: pageParam, limit: pageLimit },
        { auth: true, signal },
      ),
    getNextPageParam: (page) => page.next_cursor || undefined,
  })

  const services = useQuery({
    queryKey: ['services', 'catalog'],
    retry: false,
    queryFn: ({ signal }) => loadOrganizationServices(signal),
  })

  const items = pageItems(people)
  const broken = items === null
  const loadedEmpty = people.isSuccess && !broken && items.length === 0

  return (
    <div className="manage">
      <h1>Команда</h1>
      {organizationId ? null : <ErrorMessage>Организация не найдена</ErrorMessage>}
      {loadedEmpty ? null : (
        <Button variant="primary" disabled={!organizationId} onClick={() => setCreating(true)}>
          Новый мастер
        </Button>
      )}
      {organizationId !== '' && people.isPending ? (
        <div className="manage__list" aria-busy="true" aria-label="Загружаем">
          <Skeleton height={96} />
          <Skeleton height={96} />
        </div>
      ) : people.isError && !people.data ? (
        <div className="manage__list">
          <ErrorMessage>{teamListError(people.error, 'Не удалось загрузить команду')}</ErrorMessage>
          <Button variant="normal" onClick={() => void people.refetch()}>
            Повторить
          </Button>
        </div>
      ) : broken ? (
        <div className="manage__list">
          <ErrorMessage>Сервер вернул непонятный ответ</ErrorMessage>
          <Button variant="normal" onClick={() => void people.refetch()}>
            Повторить
          </Button>
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title="Пока нет мастеров"
          text="Добавьте мастера, затем назначьте услуги и неделю."
          action={
            <Button variant="primary" disabled={!organizationId} onClick={() => setCreating(true)}>
              Новый мастер
            </Button>
          }
        />
      ) : (
        <div className="manage__list" aria-busy={people.isFetching && !people.isFetchingNextPage ? true : undefined}>
          {services.isError ? (
            <div className="manage__list">
              <ErrorMessage>{teamListError(services.error, 'Не удалось загрузить услуги')}</ErrorMessage>
              <Button variant="normal" onClick={() => void services.refetch()}>
                Повторить
              </Button>
            </div>
          ) : null}
          {items.map((person) => (
            <ListCard
              key={person.id}
              to={`/manage/team/${person.id}`}
              title={person.name}
              meta={formatRating(person.rating_avg ?? 0, person.rating_count ?? 0)}
            >
              {services.isPending ? (
                <Skeleton width="50%" height={20} />
              ) : (
                <span className="visit-row__line">{serviceLine(person, services.data, services.isError)}</span>
              )}
            </ListCard>
          ))}
          {people.isFetchNextPageError ? (
            <ErrorMessage>{teamListError(people.error, 'Не удалось загрузить команду')}</ErrorMessage>
          ) : null}
          {people.hasNextPage ? (
            <Button variant="normal" disabled={people.isFetchingNextPage} onClick={() => void people.fetchNextPage()}>
              {people.isFetchingNextPage ? 'Загружаем…' : 'Показать ещё'}
            </Button>
          ) : null}
        </div>
      )}
      {creating ? (
        <CreateMasterDialog organizationId={organizationId} onClose={() => setCreating(false)} />
      ) : null}
    </div>
  )
}

function CreateMasterDialog({ organizationId, onClose }: { organizationId: string; onClose: () => void }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [createdId, setCreatedId] = useState<string | null>(null)
  const [banner, setBanner] = useState<string | null>(null)
  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: '', bio: '' },
  })
  const pending = form.formState.isSubmitting

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    void form.handleSubmit((values) => create(values))(event)
  }

  async function create(values: ProfileValues) {
    if (!organizationId) {
      setBanner('Организация не найдена')
      return
    }
    setBanner(null)
    try {
      let personId = createdId
      if (!personId) {
        const created = await createPersonnel(
          { organization_id: organizationId, name: values.name, service_ids: [] },
          { auth: true },
        )
        personId = created.id
        setCreatedId(created.id)
        queryClient.setQueryData(['personnel', created.id], created)
      }
      if (values.bio !== '') {
        const saved = await updatePersonnel(personId, { bio: values.bio }, { auth: true })
        if (saved) queryClient.setQueryData(['personnel', personId], saved)
      }
      await queryClient.invalidateQueries({ queryKey: ['personnel'] })
      await queryClient.invalidateQueries({ queryKey: ['storefront', 'personnel'] })
      navigate(`/manage/team/${personId}`)
    } catch (error) {
      const failure = teamSaveFailure(error, false)
      if (failure.kind === 'fields' && applyFieldNotice(form, failure.fields)) return
      setBanner(failure.kind === 'fields' ? 'Проверьте поля формы' : failure.text)
    }
  }

  return (
    <Dialog title="Новый мастер" pending={pending} onClose={onClose}>
      <form noValidate onSubmit={onSubmit}>
        {banner ? <ErrorMessage>{banner}</ErrorMessage> : null}
        {createdId ? (
          <p className="manage__note">Мастер уже создан. Сохраняем текст о нём и открываем карточку.</p>
        ) : null}
        <TextField
          label="Имя"
          autoComplete="off"
          maxLength={200}
          disabled={pending || createdId !== null}
          error={form.formState.errors.name?.message}
          {...form.register('name')}
        />
        <AreaField
          label="О мастере"
          hint="Необязательно. На витрине этот текст виден гостям."
          maxLength={2000}
          disabled={pending}
          error={form.formState.errors.bio?.message}
          {...form.register('bio')}
        />
        <div className="dialog__actions">
          <Button type="submit" variant="primary" disabled={pending} aria-busy={pending || undefined}>
            {pending ? 'Добавляем…' : 'Добавить'}
          </Button>
          <Button variant="quiet" disabled={pending} onClick={onClose}>
            Отмена
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
