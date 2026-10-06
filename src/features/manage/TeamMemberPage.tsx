import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type UseInfiniteQueryResult,
} from '@tanstack/react-query'
import { useId, useState, type FormEvent } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import { hideReview } from '@/api/bookings.ts'
import type { Page } from '@/api/http.ts'
import { isApiError } from '@/api/http.ts'
import { getOrganization, inviteStaff } from '@/api/organizations.ts'
import {
  createScheduleException,
  deletePersonnel,
  deleteScheduleException,
  getPersonnel,
  listPersonnelReviews,
  listScheduleExceptions,
  listWorkingHours,
  replacePersonnelServices,
  replaceWorkingHours,
  updatePersonnel,
} from '@/api/personnel.ts'
import type { Personnel, PublicReview, ScheduleException, Service } from '@/api/types.ts'
import { zodResolver } from '@/auth/zodResolver.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { formatDayLabel, salonDay } from '@/features/booking/time.ts'
import { applyFieldNotice } from '@/features/entry/form.ts'
import { AreaField } from '@/features/manage/AreaField.tsx'
import { loadOrganizationPersonnel } from '@/features/manage/serviceForm.ts'
import {
  clearPendingInvite,
  deleteMasterError,
  emailTakenText,
  emptyWeek,
  exceptionBody,
  exceptionSchema,
  futureMasterText,
  hoursFromWeek,
  inviteSchema,
  loadOrganizationServices,
  masterHasLiveBooking,
  otherMasterNames,
  personnelPatch,
  profileSchema,
  profileValues,
  readPendingInvite,
  sameIds,
  sameWeek,
  serviceOwnerNote,
  teamListError,
  teamSaveFailure,
  weekdayLabels,
  weekFromHours,
  writePendingInvite,
  type DayDraft,
  type ExceptionValues,
  type InviteValues,
  type PendingInvite,
  type ProfileValues,
} from '@/features/manage/teamForm.ts'
import { formatRating, formatScore } from '@/features/storefront/format.ts'
import { formatVisitMoment } from '@/features/visits/format.ts'
import { PortfolioEditor } from '@/features/work/PortfolioPage.tsx'
import { formatShift } from '@/features/work/day.ts'
import { Button } from '@/ui/Button.tsx'
import { Dialog } from '@/ui/Dialog.tsx'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { ListCard } from '@/ui/ListCard.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import { TextField } from '@/ui/TextField.tsx'
import './manage.css'
import '@/features/work/portfolio.css'

type ReviewPages = UseInfiniteQueryResult<InfiniteData<Page<PublicReview>>, Error>

function isMissingMaster(error: unknown): boolean {
  return isApiError(error) && (error.status === 404 || error.status === 422)
}

function reviewItems(query: ReviewPages): PublicReview[] | null {
  const pages = query.data?.pages
  if (!pages) return []
  if (pages.some((page) => !page || !Array.isArray(page.items))) return null
  const seen = new Set<string>()
  return pages.flatMap((page) => page.items).filter((review) => {
    if (!review?.id || seen.has(review.id)) return false
    seen.add(review.id)
    return true
  })
}

export function TeamMemberPage() {
  const { id = '' } = useParams()
  const auth = useAuth()
  const organizationId = auth.user?.organization_id ?? ''
  const person = useQuery({
    queryKey: ['personnel', id],
    enabled: id !== '',
    retry: false,
    queryFn: ({ signal }) => getPersonnel(id, { auth: true, signal }),
  })

  const foreign =
    person.isSuccess && organizationId !== '' && person.data.organization_id !== organizationId

  if (id === '' || foreign || (person.isError && isMissingMaster(person.error))) {
    return (
      <div className="manage">
        <h1>Мастер</h1>
        <EmptyState title="Мастер не найден" action={<Link className="button button--normal" to="/manage/team">К команде</Link>} />
      </div>
    )
  }

  return (
    <div className="manage">
      {person.isPending ? (
        <div className="manage__list" aria-busy="true" aria-label="Загружаем">
          <Skeleton height={36} width="40%" />
          <Skeleton height={160} />
        </div>
      ) : person.isError ? (
        <div className="manage__list">
          <h1>Мастер</h1>
          <ErrorMessage>{teamListError(person.error, 'Не удалось загрузить мастера')}</ErrorMessage>
          <Button variant="normal" onClick={() => void person.refetch()}>
            Повторить
          </Button>
        </div>
      ) : (
        <Member key={person.data.id} person={person.data} />
      )}
    </div>
  )
}

function Member({ person }: { person: Personnel }) {
  const organization = useQuery({
    queryKey: ['organization', person.organization_id],
    retry: false,
    staleTime: 60_000,
    queryFn: ({ signal }) => getOrganization(person.organization_id, { signal }),
  })
  const timeZone = organization.data?.timezone

  return (
    <>
      <h1>{person.name}</h1>
      <p className="manage__note">{formatRating(person.rating_avg ?? 0, person.rating_count ?? 0)}</p>
      <Link className="text-link" to="/manage/team">
        Вся команда
      </Link>
      <ProfileForm person={person} />
      <ServicesForm person={person} />
      <WeekForm personnelId={person.id} />
      <ExceptionsForm personnelId={person.id} timeZone={timeZone} zoneReady={!organization.isPending} />
      <div className="manage__wide">
        <PortfolioEditor personnelId={person.id} organizationId={person.organization_id} headingLevel={2} />
      </div>
      <Reviews personnelId={person.id} timeZone={timeZone} />
      <InviteForm person={person} timeZone={timeZone} />
      <DeleteMaster person={person} />
    </>
  )
}

function ProfileForm({ person }: { person: Personnel }) {
  const queryClient = useQueryClient()
  const [banner, setBanner] = useState<string | null>(null)
  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: profileValues(person),
    values: profileValues(person),
    resetOptions: { keepDirtyValues: true },
  })
  const pending = form.formState.isSubmitting

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    void form.handleSubmit((values) => save(values))(event)
  }

  async function save(values: ProfileValues) {
    setBanner(null)
    const changes = personnelPatch(person, values)
    if (!changes) {
      setBanner('Измените имя или текст о мастере')
      return
    }
    try {
      const saved = await updatePersonnel(person.id, changes, { auth: true })
      const next = saved ?? { ...person, ...changes }
      queryClient.setQueryData(['personnel', person.id], next)
      form.reset(profileValues(next))
      void queryClient.invalidateQueries({ queryKey: ['personnel'] })
      void queryClient.invalidateQueries({ queryKey: ['storefront'] })
    } catch (error) {
      const failure = teamSaveFailure(error, false)
      if (failure.kind === 'fields' && applyFieldNotice(form, failure.fields)) return
      setBanner(failure.kind === 'fields' ? 'Проверьте поля формы' : failure.text)
    }
  }

  return (
    <section className="manage__section" aria-labelledby="team-profile">
      <h2 id="team-profile">Имя и текст</h2>
      <form className="manage__form" noValidate onSubmit={onSubmit}>
        {banner ? <ErrorMessage>{banner}</ErrorMessage> : null}
        <TextField
          label="Имя"
          autoComplete="off"
          maxLength={200}
          disabled={pending}
          error={form.formState.errors.name?.message}
          {...form.register('name')}
        />
        <AreaField
          label="О мастере"
          hint="Этот текст виден на витрине"
          maxLength={2000}
          disabled={pending}
          error={form.formState.errors.bio?.message}
          {...form.register('bio')}
        />
        <Button type="submit" variant="primary" disabled={pending} aria-busy={pending || undefined}>
          {pending ? 'Сохраняем…' : 'Сохранить'}
        </Button>
      </form>
    </section>
  )
}

function ServicesForm({ person }: { person: Personnel }) {
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState<string[] | null>(null)
  const [banner, setBanner] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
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

  const services = catalog.data ?? []
  const catalogIds = new Set(services.map((service) => service.id))
  const savedVisible = (person.service_ids ?? []).filter((id) => catalogIds.has(id))
  const checked = new Set(draft ?? savedVisible)
  const ready = catalog.isSuccess && people.isSuccess

  function toggle(serviceId: string) {
    const next = new Set(checked)
    if (next.has(serviceId)) next.delete(serviceId)
    else next.add(serviceId)
    setDraft([...next])
    setBanner(null)
    setNote(null)
  }

  async function save() {
    if (pending || !ready) return
    setPending(true)
    setBanner(null)
    setNote(null)
    const owners = people.data ?? []
    const chosen = [...checked].filter((id) => {
      const mine = (person.service_ids ?? []).includes(id)
      return mine || otherMasterNames(id, person.id, owners).length === 0
    })
    const hidden = (person.service_ids ?? []).filter((id) => !catalogIds.has(id))
    const next = [...chosen, ...hidden]
    if (sameIds(next, person.service_ids ?? [])) {
      setNote('Набор услуг не изменился')
      setPending(false)
      return
    }
    try {
      const updated = await replacePersonnelServices(person.id, next, { auth: true })
      queryClient.setQueryData(['personnel', person.id], updated)
      setDraft(null)
      setNote('Услуги сохранены')
      void queryClient.invalidateQueries({ queryKey: ['personnel'] })
      void queryClient.invalidateQueries({ queryKey: ['storefront', 'personnel'] })
      void queryClient.invalidateQueries({ queryKey: ['availability'] })
    } catch (error) {
      const failure = teamSaveFailure(error, true)
      setBanner(failure.kind === 'fields' ? 'Проверьте услуги' : failure.text)
    } finally {
      setPending(false)
    }
  }

  return (
    <section className="manage__section" aria-labelledby="team-services">
      <h2 id="team-services">Услуги</h2>
      <p className="manage__note">У услуги один мастер. Чужую услугу отсюда не переназначить.</p>
      {catalog.isPending || people.isPending ? (
        <div className="manage__list" aria-busy="true" aria-label="Загружаем">
          <Skeleton height={44} />
          <Skeleton height={44} />
        </div>
      ) : null}
      {catalog.isError ? (
        <div className="manage__list">
          <ErrorMessage>{teamListError(catalog.error, 'Не удалось загрузить услуги')}</ErrorMessage>
          <Button variant="normal" onClick={() => void catalog.refetch()}>
            Повторить
          </Button>
        </div>
      ) : null}
      {people.isError ? (
        <div className="manage__list">
          <ErrorMessage>{teamListError(people.error, 'Не удалось загрузить мастеров')}</ErrorMessage>
          <Button variant="normal" onClick={() => void people.refetch()}>
            Повторить
          </Button>
        </div>
      ) : null}
      {ready && services.length === 0 ? <EmptyState title="В прайсе нет услуг" text="Назначить мастеру пока нечего." /> : null}
      {ready && services.length > 0 ? (
        <>
          {banner ? <ErrorMessage>{banner}</ErrorMessage> : null}
          {note ? <p className="manage__note">{note}</p> : null}
          <fieldset className="manage__checks" disabled={pending}>
            <legend className="field__label">Что делает этот мастер</legend>
            {services.map((service) => (
              <ServiceChoice
                key={service.id}
                service={service}
                personnelId={person.id}
                mine={(person.service_ids ?? []).includes(service.id)}
                people={people.data ?? []}
                checked={checked.has(service.id)}
                onToggle={() => toggle(service.id)}
              />
            ))}
          </fieldset>
          <Button variant="primary" disabled={pending} aria-busy={pending || undefined} onClick={() => void save()}>
            {pending ? 'Сохраняем…' : 'Сохранить услуги'}
          </Button>
        </>
      ) : null}
    </section>
  )
}

function ServiceChoice({
  service,
  personnelId,
  mine,
  people,
  checked,
  onToggle,
}: {
  service: Service
  personnelId: string
  mine: boolean
  people: Personnel[]
  checked: boolean
  onToggle: () => void
}) {
  const others = otherMasterNames(service.id, personnelId, people)
  const locked = !mine && others.length > 0
  const notes = [
    locked ? serviceOwnerNote(others) : '',
    service.active ? '' : 'выключена',
  ].filter(Boolean)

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

function WeekForm({ personnelId }: { personnelId: string }) {
  const queryClient = useQueryClient()
  const [days, setDays] = useState<DayDraft[] | null>(null)
  const [banner, setBanner] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const hours = useQuery({
    queryKey: ['working-hours', personnelId],
    retry: false,
    queryFn: ({ signal }) => listWorkingHours(personnelId, { auth: true, signal }),
  })
  const rows = hours.isSuccess && Array.isArray(hours.data) ? hours.data : null
  const shown = days ?? (rows ? weekFromHours(rows) : emptyWeek())

  function edit(weekday: number, key: 'start' | 'end', value: string) {
    const next = shown.map((day, index) => (index === weekday ? { ...day, [key]: value } : day))
    setDays(next)
    setBanner(null)
    setNote(null)
  }

  async function save() {
    if (pending || !rows) return
    const payload = hoursFromWeek(shown)
    if ('text' in payload) {
      setBanner(payload.text)
      setNote(null)
      return
    }
    if (sameWeek(shown, rows)) {
      setNote('Неделя не изменилась')
      setBanner(null)
      return
    }
    setPending(true)
    setBanner(null)
    setNote(null)
    try {
      const saved = await replaceWorkingHours(personnelId, payload.hours, { auth: true })
      queryClient.setQueryData(['working-hours', personnelId], saved)
      setDays(null)
      setNote('Неделя сохранена')
      void queryClient.invalidateQueries({ queryKey: ['working-hours', personnelId] })
      void queryClient.invalidateQueries({ queryKey: ['availability'] })
    } catch (error) {
      const failure = teamSaveFailure(error, true)
      setBanner(failure.kind === 'fields' ? 'Проверьте часы' : failure.text)
    } finally {
      setPending(false)
    }
  }

  return (
    <section className="manage__section" aria-labelledby="team-week">
      <h2 id="team-week">Неделя</h2>
      <p className="manage__note">Неделя с понедельника. Пустой день — выходной. Одна кнопка сохраняет всю неделю.</p>
      {hours.isPending ? (
        <div aria-busy="true" aria-label="Загружаем">
          <Skeleton height={220} />
        </div>
      ) : hours.isError ? (
        <div className="manage__list">
          <ErrorMessage>{teamListError(hours.error, 'Не удалось загрузить неделю')}</ErrorMessage>
          <Button variant="normal" onClick={() => void hours.refetch()}>
            Повторить
          </Button>
        </div>
      ) : !rows ? (
        <div className="manage__list">
          <ErrorMessage>Сервер вернул непонятный ответ</ErrorMessage>
          <Button variant="normal" onClick={() => void hours.refetch()}>
            Повторить
          </Button>
        </div>
      ) : (
        <>
          {banner ? <ErrorMessage>{banner}</ErrorMessage> : null}
          {note ? <p className="manage__note">{note}</p> : null}
          <div className="manage__week">
            {weekdayLabels.map((label, weekday) => (
              <DayRow
                key={label}
                label={label}
                day={shown[weekday] ?? { start: '', end: '' }}
                disabled={pending}
                onStart={(value) => edit(weekday, 'start', value)}
                onEnd={(value) => edit(weekday, 'end', value)}
              />
            ))}
          </div>
          <Button variant="primary" disabled={pending} aria-busy={pending || undefined} onClick={() => void save()}>
            {pending ? 'Сохраняем…' : 'Сохранить неделю'}
          </Button>
        </>
      )}
    </section>
  )
}

function DayRow({
  label,
  day,
  disabled,
  onStart,
  onEnd,
}: {
  label: string
  day: DayDraft
  disabled: boolean
  onStart: (value: string) => void
  onEnd: (value: string) => void
}) {
  const labelId = useId()
  return (
    <div className="manage__day" role="group" aria-labelledby={labelId}>
      <p id={labelId} className="manage__day-label">
        {label}
      </p>
      <TextField label="Начало" type="time" value={day.start} disabled={disabled} onChange={(event) => onStart(event.target.value)} />
      <TextField label="Конец" type="time" value={day.end} disabled={disabled} onChange={(event) => onEnd(event.target.value)} />
    </div>
  )
}

function ExceptionsForm({
  personnelId,
  timeZone,
  zoneReady,
}: {
  personnelId: string
  timeZone: string | undefined
  zoneReady: boolean
}) {
  const queryClient = useQueryClient()
  const fromDay = timeZone ? salonDay(timeZone, new Date()) : null
  const exceptions = useQuery({
    queryKey: ['schedule-exceptions', personnelId, fromDay ?? 'all'],
    enabled: zoneReady,
    retry: false,
    queryFn: ({ signal }) =>
      listScheduleExceptions(personnelId, fromDay ? { from_day: fromDay } : {}, { auth: true, signal }),
  })
  const [removing, setRemoving] = useState<ScheduleException | null>(null)

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ['schedule-exceptions', personnelId] })
    await queryClient.invalidateQueries({ queryKey: ['availability'] })
  }

  const rows = exceptions.isSuccess && Array.isArray(exceptions.data) ? exceptions.data : null

  return (
    <section className="manage__section" aria-labelledby="team-exceptions">
      <h2 id="team-exceptions">Исключения</h2>
      <p className="manage__note">Один день: выходной или другие часы. Если записи выпадут из новых часов, день не меняется.</p>
      <ExceptionCreate personnelId={personnelId} onSaved={refresh} />
      {!zoneReady || exceptions.isPending ? (
        <div aria-busy="true" aria-label="Загружаем">
          <Skeleton height={72} />
        </div>
      ) : exceptions.isError ? (
        <div className="manage__list">
          <ErrorMessage>{teamListError(exceptions.error, 'Не удалось загрузить исключения')}</ErrorMessage>
          <Button variant="normal" onClick={() => void exceptions.refetch()}>
            Повторить
          </Button>
        </div>
      ) : !rows ? (
        <div className="manage__list">
          <ErrorMessage>Сервер вернул непонятный ответ</ErrorMessage>
          <Button variant="normal" onClick={() => void exceptions.refetch()}>
            Повторить
          </Button>
        </div>
      ) : rows.length === 0 ? (
        <EmptyState title="Исключений нет" text="Выходные и другие часы на отдельные даты появятся здесь." />
      ) : (
        <div className="manage__list">
          {rows.map((row) => (
            <ListCard key={row.id} title={formatDayLabel(row.day) ?? row.day} meta={exceptionLabel(row)}>
              <div className="manage__row-actions">
                <Button variant="danger" onClick={() => setRemoving(row)}>
                  Удалить
                </Button>
              </div>
            </ListCard>
          ))}
        </div>
      )}
      {removing ? (
        <DeleteExceptionDialog
          personnelId={personnelId}
          exception={removing}
          onClose={() => setRemoving(null)}
          onDeleted={async () => {
            setRemoving(null)
            await refresh()
          }}
        />
      ) : null}
    </section>
  )
}

function exceptionLabel(row: ScheduleException): string {
  if (row.unavailable) return 'Выходной'
  return formatShift(row.work_start, row.work_end) ?? 'Часы не указаны'
}

function ExceptionCreate({ personnelId, onSaved }: { personnelId: string; onSaved: () => Promise<void> }) {
  const [banner, setBanner] = useState<string | null>(null)
  const form = useForm<ExceptionValues>({
    resolver: zodResolver(exceptionSchema),
    defaultValues: { day: '', unavailable: true, work_start: '', work_end: '' },
  })
  const pending = form.formState.isSubmitting
  const unavailable = form.watch('unavailable')

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    void form.handleSubmit((values) => save(values))(event)
  }

  async function save(values: ExceptionValues) {
    setBanner(null)
    try {
      await createScheduleException(personnelId, exceptionBody(values), { auth: true })
      form.reset({ day: '', unavailable: true, work_start: '', work_end: '' })
      await onSaved()
    } catch (error) {
      const failure = teamSaveFailure(error, true)
      if (failure.kind === 'fields' && applyFieldNotice(form, failure.fields)) return
      setBanner(failure.kind === 'keep' ? failure.text : failure.kind === 'fields' ? 'Проверьте поля' : failure.text)
    }
  }

  return (
    <form className="manage__form" noValidate onSubmit={onSubmit}>
      <h3 className="manage__subhead">Новое исключение</h3>
      {banner ? <ErrorMessage>{banner}</ErrorMessage> : null}
      <TextField label="Дата" type="date" disabled={pending} error={form.formState.errors.day?.message} {...form.register('day')} />
      <label className="manage__check">
        <input type="checkbox" disabled={pending} {...form.register('unavailable')} />
        <span>Выходной</span>
      </label>
      {unavailable ? null : (
        <div className="manage__hours">
          <TextField
            label="Начало"
            type="time"
            disabled={pending}
            error={form.formState.errors.work_start?.message}
            {...form.register('work_start')}
          />
          <TextField
            label="Конец"
            type="time"
            disabled={pending}
            error={form.formState.errors.work_end?.message}
            {...form.register('work_end')}
          />
        </div>
      )}
      <Button type="submit" variant="primary" disabled={pending} aria-busy={pending || undefined}>
        {pending ? 'Сохраняем…' : 'Сохранить исключение'}
      </Button>
    </form>
  )
}

function DeleteExceptionDialog({
  personnelId,
  exception,
  onClose,
  onDeleted,
}: {
  personnelId: string
  exception: ScheduleException
  onClose: () => void
  onDeleted: () => Promise<void>
}) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const when = formatDayLabel(exception.day) ?? exception.day

  async function remove() {
    if (pending) return
    setPending(true)
    setError(null)
    try {
      await deleteScheduleException(personnelId, exception.id, { auth: true })
      await onDeleted()
    } catch (failure) {
      setError(teamListError(failure, 'Исключение не удалено'))
      setPending(false)
    }
  }

  return (
    <Dialog title="Удалить исключение" pending={pending} onClose={onClose}>
      <p className="manage__note">
        {when}, {exceptionLabel(exception).toLowerCase()}. День снова пойдёт по неделе.
      </p>
      {error ? <ErrorMessage>{error}</ErrorMessage> : null}
      <div className="dialog__actions">
        <Button variant="danger" disabled={pending} aria-busy={pending || undefined} onClick={() => void remove()}>
          {pending ? 'Удаляем…' : 'Удалить'}
        </Button>
        <Button variant="quiet" disabled={pending} onClick={onClose}>
          Не удалять
        </Button>
      </div>
    </Dialog>
  )
}

function Reviews({ personnelId, timeZone }: { personnelId: string; timeZone: string | undefined }) {
  const [hiding, setHiding] = useState<PublicReview | null>(null)
  const reviews = useInfiniteQuery({
    queryKey: ['personnel', personnelId, 'reviews'],
    initialPageParam: null as string | null,
    retry: false,
    queryFn: ({ pageParam, signal }) =>
      listPersonnelReviews(personnelId, { cursor: pageParam, limit: 20 }, { auth: true, signal }),
    getNextPageParam: (page) => page.next_cursor || undefined,
  })
  const items = reviewItems(reviews)
  const broken = items === null

  return (
    <section className="manage__section" aria-labelledby="team-reviews">
      <h2 id="team-reviews">Отзывы</h2>
      {reviews.isPending ? (
        <div aria-busy="true" aria-label="Загружаем">
          <Skeleton height={88} />
        </div>
      ) : reviews.isError && !reviews.data ? (
        <div className="manage__list">
          <ErrorMessage>{teamListError(reviews.error, 'Не удалось загрузить отзывы')}</ErrorMessage>
          <Button variant="normal" onClick={() => void reviews.refetch()}>
            Повторить
          </Button>
        </div>
      ) : broken ? (
        <div className="manage__list">
          <ErrorMessage>Сервер вернул непонятный ответ</ErrorMessage>
          <Button variant="normal" onClick={() => void reviews.refetch()}>
            Повторить
          </Button>
        </div>
      ) : items.length === 0 ? (
        <EmptyState title="Пока нет отзывов" />
      ) : (
        <div className="manage__list">
          {items.map((review) => (
            <ListCard key={review.id} title={review.author?.trim() || 'Клиент'} meta={formatScore(review.rating)}>
              {review.comment?.trim() ? <span className="visit-row__line">{review.comment}</span> : null}
              <span className="visit-row__line">
                {timeZone ? formatVisitMoment(review.created_at, timeZone) ?? review.created_at : review.created_at}
              </span>
              <div className="manage__row-actions">
                <Button variant="danger" onClick={() => setHiding(review)}>
                  Скрыть отзыв
                </Button>
              </div>
            </ListCard>
          ))}
          {reviews.isFetchNextPageError ? (
            <ErrorMessage>{teamListError(reviews.error, 'Не удалось загрузить отзывы')}</ErrorMessage>
          ) : null}
          {reviews.hasNextPage ? (
            <Button variant="normal" disabled={reviews.isFetchingNextPage} onClick={() => void reviews.fetchNextPage()}>
              {reviews.isFetchingNextPage ? 'Загружаем…' : 'Показать ещё'}
            </Button>
          ) : null}
        </div>
      )}
      {hiding ? <HideReviewDialog personnelId={personnelId} review={hiding} onClose={() => setHiding(null)} /> : null}
    </section>
  )
}

function HideReviewDialog({
  personnelId,
  review,
  onClose,
}: {
  personnelId: string
  review: PublicReview
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function hide() {
    if (pending) return
    setPending(true)
    setError(null)
    try {
      await hideReview(review.id, { auth: true })
      await queryClient.invalidateQueries({ queryKey: ['personnel', personnelId, 'reviews'] })
      await queryClient.invalidateQueries({ queryKey: ['storefront', 'reviews', personnelId] })
      await queryClient.invalidateQueries({ queryKey: ['personnel', personnelId] })
      await queryClient.invalidateQueries({ queryKey: ['storefront', 'master', personnelId] })
      onClose()
    } catch (failure) {
      setError(teamListError(failure, 'Отзыв не скрыт'))
      setPending(false)
    }
  }

  return (
    <Dialog title="Скрыть отзыв" pending={pending} onClose={onClose}>
      {error ? <ErrorMessage>{error}</ErrorMessage> : null}
      <p className="manage__note">Отзыв пропадёт с публичной страницы мастера. Оценка пересчитается.</p>
      <div className="dialog__actions">
        <Button variant="quiet" disabled={pending} onClick={onClose}>
          Не скрывать
        </Button>
        <Button variant="danger" disabled={pending} aria-busy={pending || undefined} onClick={() => void hide()}>
          {pending ? 'Скрываем…' : 'Скрыть отзыв'}
        </Button>
      </div>
    </Dialog>
  )
}

function InviteForm({ person, timeZone }: { person: Personnel; timeZone: string | undefined }) {
  const [pendingInvite, setPendingInvite] = useState<PendingInvite | null>(() => readPendingInvite(person.id))
  const [banner, setBanner] = useState<string | null>(null)
  const form = useForm<InviteValues>({
    resolver: zodResolver(inviteSchema),
    defaultValues: { email: '' },
  })
  const pending = form.formState.isSubmitting
  const until =
    pendingInvite && timeZone ? formatVisitMoment(pendingInvite.expiresAt, timeZone) : null

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    void form.handleSubmit((values) => send(values))(event)
  }

  async function send(values: InviteValues) {
    setBanner(null)
    try {
      const invitation = await inviteStaff(
        person.organization_id,
        { email: values.email, personnel_id: person.id },
        { auth: true },
      )
      const next = { email: invitation.email, expiresAt: invitation.expires_at }
      writePendingInvite(person.id, next)
      setPendingInvite(next)
      form.reset({ email: '' })
    } catch (error) {
      const failure = teamSaveFailure(error, false)
      if (failure.kind === 'fields') {
        if (failure.fields.email === emailTakenText && pendingInvite?.email === values.email) {
          clearPendingInvite(person.id)
          setPendingInvite(null)
        }
        if (applyFieldNotice(form, failure.fields)) return
      }
      setBanner(failure.kind === 'fields' ? 'Проверьте почту' : failure.text)
    }
  }

  return (
    <section className="manage__section" aria-labelledby="team-invite">
      <h2 id="team-invite">Пригласить в приложение</h2>
      <p className="manage__note">
        Письмо ведёт на принятие приглашения. Пока мастер его не принял, входа в приложение нет.
      </p>
      {pendingInvite ? (
        <p className="manage__lock">
          Приглашение на {pendingInvite.email} ещё не принято.
          {until ? ` Ссылка действует до ${until}.` : ''}
        </p>
      ) : null}
      <form className="manage__form" noValidate onSubmit={onSubmit}>
        {banner ? <ErrorMessage>{banner}</ErrorMessage> : null}
        <TextField
          label="Почта"
          type="email"
          autoComplete="email"
          disabled={pending}
          error={form.formState.errors.email?.message}
          {...form.register('email')}
        />
        <Button type="submit" variant="primary" disabled={pending} aria-busy={pending || undefined}>
          {pending ? 'Отправляем…' : 'Пригласить в приложение'}
        </Button>
      </form>
    </section>
  )
}

function DeleteMaster({ person }: { person: Personnel }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  const [refused, setRefused] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const future = useQuery({
    queryKey: ['bookings', 'personnel-live', person.id],
    retry: false,
    queryFn: ({ signal }) => masterHasLiveBooking(person.id, signal),
  })
  const blocked = future.data === true || refused

  return (
    <section className="manage__section" aria-labelledby="team-delete">
      <h2 id="team-delete">Удаление</h2>
      {future.isPending ? <Skeleton height={44} width="160px" /> : null}
      {future.isError ? (
        <div className="manage__list">
          <ErrorMessage>{teamListError(future.error, 'Не удалось проверить записи')}</ErrorMessage>
          <Button variant="normal" onClick={() => void future.refetch()}>
            Повторить
          </Button>
        </div>
      ) : null}
      {future.isPending ? null : blocked ? (
        <Button variant="danger" disabled aria-describedby="team-delete-block">
          Удалить
        </Button>
      ) : (
        <Button
          variant="danger"
          onClick={() => {
            setError(null)
            setConfirming(true)
          }}
        >
          Удалить
        </Button>
      )}
      {blocked ? (
        <p className="manage__lock" id="team-delete-block">
          {futureMasterText}
        </p>
      ) : (
        <p className="manage__note">Удаление отключает вход мастера. Прошедшие визиты остаются.</p>
      )}
      {error ? <ErrorMessage>{error}</ErrorMessage> : null}
      {confirming ? (
        <DeleteMasterDialog
          person={person}
          onClose={() => setConfirming(false)}
          onDeleted={() => {
            queryClient.removeQueries({ queryKey: ['personnel', person.id] })
            void queryClient.invalidateQueries({ queryKey: ['personnel'] })
            void queryClient.invalidateQueries({ queryKey: ['storefront', 'personnel'] })
            navigate('/manage/team')
          }}
          onRefused={() => {
            setConfirming(false)
            setRefused(true)
            setError(null)
          }}
        />
      ) : null}
    </section>
  )
}

function DeleteMasterDialog({
  person,
  onClose,
  onDeleted,
  onRefused,
}: {
  person: Personnel
  onClose: () => void
  onDeleted: () => void
  onRefused: () => void
}) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function remove() {
    if (pending) return
    setPending(true)
    setError(null)
    try {
      await deletePersonnel(person.id, { auth: true })
      onDeleted()
    } catch (failure) {
      const result = deleteMasterError(failure)
      if (result.gone) {
        onDeleted()
        return
      }
      if (result.active) {
        onRefused()
        return
      }
      setError(result.text)
      setPending(false)
    }
  }

  return (
    <Dialog title="Удалить мастера" pending={pending} onClose={onClose}>
      <p className="manage__note">Удалить мастера {person.name}? Вход в приложение отключится. Прошедшие визиты останутся.</p>
      {error ? <ErrorMessage>{error}</ErrorMessage> : null}
      <div className="dialog__actions">
        <Button variant="danger" disabled={pending} aria-busy={pending || undefined} onClick={() => void remove()}>
          {pending ? 'Удаляем…' : 'Удалить'}
        </Button>
        <Button variant="quiet" disabled={pending} onClick={onClose}>
          Не удалять
        </Button>
      </div>
    </Dialog>
  )
}
