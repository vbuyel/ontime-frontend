import { useInfiniteQuery, useQuery, useQueryClient, type InfiniteData, type UseInfiniteQueryResult } from '@tanstack/react-query'
import { useEffect, useId, useRef, useState, useSyncExternalStore, type ComponentProps } from 'react'
import { useForm } from 'react-hook-form'
import { useSearchParams } from 'react-router'
import { checkoutAiSubscription, createAiUploadUrl, createGeneration, getAiSubscription, getGeneration } from '@/api/ai.ts'
import { listBookings } from '@/api/bookings.ts'
import { isApiError, type Page } from '@/api/http.ts'
import { getService } from '@/api/services.ts'
import type { AiSubscription, Booking, Generation, Service } from '@/api/types.ts'
import { zodResolver } from '@/auth/zodResolver.ts'
import { applyFieldNotice, useCountdown } from '@/features/entry/form.ts'
import { aiSchema, consentRequired, promptHint, type AiValues } from '@/features/ai/form.ts'
import { readAiSession, rememberGeneration, subscribeAiSession, syncGeneration } from '@/features/ai/session.ts'
import { imageContentType, uploadAiPhoto } from '@/features/ai/upload.ts'
import { formatMoney } from '@/features/visits/format.ts'
import { errorText } from '@/features/visits/useVisitFacts.ts'
import { Button } from '@/ui/Button.tsx'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { SelectField } from '@/ui/SelectField.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import './ai.css'

const pageLimit = 50
const pollMs = 2000

type BookingPages = UseInfiniteQueryResult<InfiniteData<Page<Booking>>, Error>

type QuotaHold = {
  kind: 'daily' | 'monthly'
  until: number | null
}

function wantsOpenStudio(params: URLSearchParams): boolean {
  return params.get('open') === '1' || params.get('try') === '1'
}

export function AiPage() {
  const queryClient = useQueryClient()
  const [params, setParams] = useSearchParams()
  const [awaitingPayment] = useState(() => params.get('subscribed') === '1')
  const [studioOpen, setStudioOpen] = useState(() => wantsOpenStudio(params))
  const studioRef = useRef<HTMLElement | null>(null)
  const subscription = useQuery({
    queryKey: ['ai', 'subscription'],
    retry: false,
    queryFn: ({ signal }) => getAiSubscription({ auth: true, signal }),
  })

  useEffect(() => {
    if (params.get('subscribed') !== '1') return
    void queryClient.invalidateQueries({ queryKey: ['ai', 'subscription'] })
    const next = new URLSearchParams(params)
    next.delete('subscribed')
    setParams(next, { replace: true })
  }, [params, queryClient, setParams])

  useEffect(() => {
    if (!wantsOpenStudio(params)) return
    setStudioOpen(true)
    const next = new URLSearchParams(params)
    next.delete('open')
    next.delete('try')
    setParams(next, { replace: true })
  }, [params, setParams])

  useEffect(() => {
    if (!studioOpen || !studioRef.current) return
    studioRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [studioOpen])

  function openStudio() {
    setStudioOpen(true)
  }

  const active = subscription.data?.active === true
  const price = subscription.data ? moneyText(subscription.data.price_amount) : null

  return (
    <div className="ai">
      <section className="ai__hero" aria-labelledby="ai-brand">
        <div className="ai__hero-plane" aria-hidden="true">
          <span className="ai__orb ai__orb--a" />
          <span className="ai__orb ai__orb--b" />
          <span className="ai__orb ai__orb--c" />
          <span className="ai__grid" />
        </div>
        <div className="ai__hero-body">
          <p className="ai__product">OnTime</p>
          <h1 id="ai-brand" className="ai__brand">
            AI Камера
          </h1>
          <p className="ai__headline">Увидьте образ до визита</p>
          <p className="ai__support">
            Загрузите фото и получите виртуальную примерку — подписка не привязана к организации.
          </p>
          <div className="ai__cta">
            <Button
              variant="primary"
              className="ai__cta-primary"
              onClick={openStudio}
              disabled={subscription.isPending && !studioOpen}
            >
              {active ? 'Открыть AI Камеру' : 'Попробовать без подписки'}
            </Button>
            {!active && !subscription.isPending && subscription.data ? (
              <CheckoutButton returnedFromCheckout={awaitingPayment} />
            ) : null}
          </div>
          {!active && !subscription.isPending ? (
            <p className="ai__fineprint">Можно открыть камеру сразу — оплата не нужна для этой сессии.</p>
          ) : null}
        </div>
      </section>

      {!studioOpen ? (
        <section className="ai__discover" aria-labelledby="ai-discover-title">
          <h2 id="ai-discover-title" className="ai__discover-title">
            Возможности <em>AI Камеры</em>
          </h2>
          <ul className="ai__beats">
            <li>
              <h3>Примерка по фото</h3>
              <p>Опишите пожелание или выберите услугу из записей — модель подготовит изображение.</p>
            </li>
            <li>
              <h3>Без привязки к салону</h3>
              <p>Подписка на примерку личная: пользуйтесь ею в любом контексте OnTime.</p>
            </li>
            <li>
              <h3>Результат в пару минут</h3>
              <p>Запрос уходит в очередь, статус обновляется на экране, прошлый результат сохраняется в сессии.</p>
            </li>
          </ul>
          {subscription.data && !active && price ? (
            <div className="ai__plan">
              <p className="ai__plan-label">Подписка</p>
              <p className="ai__plan-price">
                {formatMoney(price, subscription.data.currency || null)}
                <span> / месяц</span>
              </p>
              <p className="ai__plan-quota">До {subscription.data.monthly_quota} примерок в месяц</p>
              <CheckoutButton returnedFromCheckout={awaitingPayment} />
            </div>
          ) : null}
        </section>
      ) : null}

      {studioOpen ? (
        <section className="ai__studio" ref={studioRef} aria-labelledby="ai-studio-title">
          <div className="ai__studio-head">
            <h2 id="ai-studio-title">Студия примерки</h2>
            <p className="ai__note">
              {active
                ? 'Подписка активна. Загрузите фото или опишите образ.'
                : 'Режим без подписки. Если сервер ограничит доступ, оформите подписку ниже.'}
            </p>
          </div>
          {subscription.isPending ? (
            <div className="ai__panel" aria-busy="true">
              <Skeleton height={20} />
              <Skeleton height={20} width="70%" />
              <Skeleton height={44} width={220} />
            </div>
          ) : subscription.isError || !subscription.data ? (
            <>
              <div className="ai__panel">
                <ErrorMessage>{errorText(subscription.error)}</ErrorMessage>
                <Button variant="normal" onClick={() => void subscription.refetch()}>
                  Повторить
                </Button>
              </div>
              <Generator
                hideGenerate={false}
                onInactive={() => {
                  queryClient.setQueryData<AiSubscription>(['ai', 'subscription'], (current) =>
                    current ? { ...current, active: false } : current,
                  )
                  void queryClient.invalidateQueries({ queryKey: ['ai', 'subscription'] })
                }}
                onQuota={() => {
                  void queryClient.invalidateQueries({ queryKey: ['ai', 'subscription'] })
                }}
              />
            </>
          ) : (
            <Fitting
              subscription={subscription.data}
              returnedFromCheckout={awaitingPayment}
              freeEntry={!subscription.data.active}
              onInactive={() => {
                queryClient.setQueryData<AiSubscription>(['ai', 'subscription'], (current) =>
                  current ? { ...current, active: false } : current,
                )
                void queryClient.invalidateQueries({ queryKey: ['ai', 'subscription'] })
              }}
              onSpent={() => void queryClient.invalidateQueries({ queryKey: ['ai', 'subscription'] })}
            />
          )}
          <SessionResults />
        </section>
      ) : null}
    </div>
  )
}

function Fitting({
  subscription,
  returnedFromCheckout,
  freeEntry,
  onInactive,
  onSpent,
}: {
  subscription: AiSubscription
  returnedFromCheckout: boolean
  freeEntry: boolean
  onInactive: () => void
  onSpent: () => void
}) {
  const price = moneyText(subscription.price_amount)
  const left = quotaLeft(subscription.used_this_month, subscription.monthly_quota)
  const monthlySpent = subscription.active && left <= 0
  const [hold, setHold] = useState<QuotaHold | null>(null)
  const wait = useCountdown(hold?.until ?? null)
  const expired = hold?.until != null && wait === 0
  const activeHold = hold && !expired ? hold : null
  const timedHold = activeHold?.until != null
  const hideGenerate = monthlySpent || timedHold || (activeHold?.kind === 'monthly' && activeHold.until == null)
  const wasSpent = useRef(monthlySpent)

  useEffect(() => {
    if (wasSpent.current && !monthlySpent) setHold(null)
    wasSpent.current = monthlySpent
  }, [monthlySpent])

  const quotaText = monthlySpent || activeHold?.kind === 'monthly'
    ? 'Лимит месяца исчерпан.'
    : activeHold?.kind === 'daily'
      ? 'Дневной лимит исчерпан.'
      : null
  const untilText = timedHold && activeHold?.until != null ? ` Снова можно после ${formatWhen(activeHold.until)}.` : ''

  return (
    <>
      {subscription.active ? (
        <dl className="ai__facts">
          <dt>Доступ</dt>
          <dd>Есть</dd>
          {price ? (
            <>
              <dt>Цена</dt>
              <dd>{formatMoney(price, subscription.currency || null)}</dd>
            </>
          ) : null}
          <dt>Осталось в этом месяце</dt>
          <dd>
            {left} из {subscription.monthly_quota}
          </dd>
        </dl>
      ) : (
        <p className="ai__badge" role="status">
          Без подписки
        </p>
      )}
      {quotaText ? (
        <p className="ai__note" role="status">
          {quotaText}
          {untilText}
        </p>
      ) : null}
      <Generator
        hideGenerate={hideGenerate}
        onInactive={onInactive}
        onQuota={(next) => {
          setHold(next)
          onSpent()
        }}
      />
      {freeEntry || !subscription.active ? (
        <div className="ai__subscribe-row">
          <CheckoutButton returnedFromCheckout={returnedFromCheckout} />
        </div>
      ) : null}
    </>
  )
}

function CheckoutButton({ returnedFromCheckout }: { returnedFromCheckout: boolean }) {
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  async function openCheckout() {
    if (pending) return
    setPending(true)
    setFailure(null)
    try {
      const { url } = await checkoutAiSubscription({ auth: true })
      if (!isHttpUrl(url)) {
        setFailure('Не удалось открыть оплату')
        setPending(false)
        return
      }
      window.location.assign(url)
    } catch (error) {
      setPending(false)
      setFailure(checkoutFailure(error))
    }
  }

  return (
    <div className="ai__checkout">
      {failure ? <ErrorMessage>{failure}</ErrorMessage> : null}
      {returnedFromCheckout && !failure ? (
        <p className="ai__note" role="status">
          Оплата ещё не подтверждена. Доступ появится, когда она пройдёт.
        </p>
      ) : null}
      <Button variant="normal" disabled={pending} aria-busy={pending || undefined} onClick={() => void openCheckout()}>
        {pending ? 'Открываем оплату…' : 'Оформить подписку'}
      </Button>
    </div>
  )
}

function Generator({
  hideGenerate,
  onInactive,
  onQuota,
}: {
  hideGenerate: boolean
  onInactive: () => void
  onQuota: (hold: QuotaHold) => void
}) {
  const form = useForm<AiValues>({
    resolver: zodResolver(aiSchema),
    defaultValues: { prompt: '', service_id: '', consent: false },
  })
  const [photo, setPhoto] = useState<File | null>(null)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [fileEpoch, setFileEpoch] = useState(0)
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const submittedId = useRef<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const consent = form.watch('consent')
  const session = useSyncExternalStore(subscribeAiSession, readAiSession, readAiSession)
  const busy = pending || isOpen(session.current)

  useEffect(() => () => abortRef.current?.abort(), [])

  useEffect(() => {
    const current = session.current
    if (!current || current.id !== submittedId.current || current.status !== 'succeeded') return
    setPhoto(null)
    setPhotoError(null)
    form.setValue('consent', false)
    setFileEpoch((value) => value + 1)
    submittedId.current = null
  }, [form, session])

  function clearPhoto() {
    setPhoto(null)
    setPhotoError(null)
    form.setValue('consent', false)
    setFileEpoch((value) => value + 1)
  }

  async function onSubmit(values: AiValues) {
    if (busy || hideGenerate) return
    setFailure(null)
    if (photo && !values.consent) {
      form.setError('consent', { message: consentRequired })
      return
    }
    const contentType = photo ? imageContentType(photo) : null
    if (photo && !contentType) {
      setPhotoError('Нужен файл JPEG или PNG.')
      return
    }

    const controller = new AbortController()
    abortRef.current?.abort()
    abortRef.current = controller
    setPending(true)
    try {
      let storageKey: string | null = null
      if (photo && contentType) {
        const target = await createAiUploadUrl(contentType, { auth: true, signal: controller.signal })
        await uploadAiPhoto(target, photo, controller.signal)
        storageKey = target.storage_key
      }
      if (controller.signal.aborted) return
      const created = await createGeneration(
        {
          prompt: values.prompt,
          service_id: values.service_id || undefined,
          source_storage_key: storageKey ?? undefined,
          consent_photo_processing: storageKey ? true : undefined,
        },
        { auth: true, signal: controller.signal },
      )
      if (controller.signal.aborted) return
      submittedId.current = created.id
      rememberGeneration(created)
      clearPhoto()
    } catch (error) {
      if (controller.signal.aborted) return
      if (isApiError(error) && error.status === 402) {
        onInactive()
        setFailure('Нужна подписка на примерку.')
        return
      }
      if (isApiError(error) && error.status === 429) {
        onQuota({ kind: quotaKind(error.detail), until: quotaUntil(error.detail, error.retryAfter) })
        return
      }
      if (isApiError(error) && applyFieldNotice(form, error.fields, { consent_photo_processing: 'consent' })) return
      setFailure(failureText(error))
    } finally {
      if (!controller.signal.aborted) setPending(false)
    }
  }

  return (
    <form className="ai__form" onSubmit={form.handleSubmit(onSubmit)} noValidate>
      {failure ? <ErrorMessage>{failure}</ErrorMessage> : null}
      <PromptField
        label="Пожелание"
        hint={promptHint}
        error={form.formState.errors.prompt?.message}
        disabled={busy}
        {...form.register('prompt')}
      />
      <ServiceOptions disabled={busy} {...form.register('service_id')} />
      <div className="field">
        <label className="field__label" htmlFor="ai-photo">
          Фото
        </label>
        <input
          key={fileEpoch}
          id="ai-photo"
          className="field__control"
          type="file"
          accept="image/jpeg,image/png,.jpg,.jpeg,.png"
          disabled={busy}
          onChange={(event) => {
            const file = event.target.files?.[0] ?? null
            setPhotoError(null)
            if (!file) {
              setPhoto(null)
              form.setValue('consent', false)
              return
            }
            if (!imageContentType(file)) {
              setPhoto(null)
              form.setValue('consent', false)
              setPhotoError('Нужен файл JPEG или PNG.')
              event.target.value = ''
              return
            }
            form.setValue('consent', false)
            setPhoto(file)
          }}
        />
        <p className="field__hint">Необязательно. Если фото выбрано, нужно согласие на обработку.</p>
        {photo ? <p className="ai__file">{photo.name}</p> : null}
        {photoError ? <p className="field__error">{photoError}</p> : null}
      </div>
      {photo ? (
        <div className="ai__check">
          <input
            id="ai-consent"
            type="checkbox"
            disabled={busy}
            aria-invalid={form.formState.errors.consent ? true : undefined}
            aria-describedby={form.formState.errors.consent ? 'ai-consent-error' : undefined}
            {...form.register('consent')}
          />
          <label htmlFor="ai-consent">Согласен на обработку этого фото</label>
        </div>
      ) : null}
      {photo && form.formState.errors.consent && !consent ? (
        <p id="ai-consent-error" className="field__error">
          {form.formState.errors.consent.message}
        </p>
      ) : null}
      {hideGenerate ? null : (
        <Button type="submit" variant="primary" disabled={busy} aria-busy={busy || undefined}>
          {busy ? 'Ждём результат…' : 'Сгенерировать'}
        </Button>
      )}
    </form>
  )
}

function ServiceOptions({ disabled, ...selectProps }: { disabled: boolean } & ComponentProps<'select'>) {
  const bookings = useInfiniteQuery({
    queryKey: ['ai', 'bookings'],
    initialPageParam: null as string | null,
    retry: false,
    queryFn: ({ pageParam, signal }) => listBookings({ cursor: pageParam, limit: pageLimit }, { auth: true, signal }),
    getNextPageParam: (page) => page.next_cursor ?? undefined,
  })
  const serviceIds = uniqueServiceIds(bookings)
  const services = useQuery({
    queryKey: ['ai', 'services', serviceIds],
    enabled: bookings.isSuccess,
    retry: false,
    queryFn: ({ signal }) => loadServices(serviceIds, signal),
  })

  if (bookings.isLoading || (serviceIds.length > 0 && services.isLoading)) {
    return (
      <div className="ai__panel" aria-busy="true" aria-label="Загружаем услуги">
        <Skeleton height={44} />
      </div>
    )
  }

  if (bookings.isError && !bookings.data) {
    return (
      <div className="ai__panel">
        <ErrorMessage>{errorText(bookings.error)}</ErrorMessage>
        <Button variant="normal" onClick={() => void bookings.refetch()}>
          Повторить
        </Button>
      </div>
    )
  }

  if (services.isError) {
    return (
      <div className="ai__panel">
        <ErrorMessage>{errorText(services.error)}</ErrorMessage>
        <Button variant="normal" onClick={() => void services.refetch()}>
          Повторить
        </Button>
      </div>
    )
  }

  const options = services.data ?? []
  if (options.length === 0 && !bookings.hasNextPage) {
    return <EmptyState title="Нет услуг из записей" text="AI Камеру можно сделать без услуги." />
  }

  return (
    <div className="ai__panel">
      {options.length > 0 ? (
        <SelectField
          label="Услуга"
          placeholder="Не выбрана"
          hint="Необязательно"
          disabled={disabled}
          options={options.map((service) => ({ value: service.id, label: service.name }))}
          {...selectProps}
        />
      ) : (
        <EmptyState title="Нет услуг из записей" text="AI Камеру можно сделать без услуги." />
      )}
      {bookings.isFetchNextPageError ? <ErrorMessage>{errorText(bookings.error)}</ErrorMessage> : null}
      {bookings.hasNextPage ? (
        <Button variant="normal" disabled={bookings.isFetchingNextPage} onClick={() => void bookings.fetchNextPage()}>
          {bookings.isFetchingNextPage ? 'Загружаем…' : 'Показать ещё'}
        </Button>
      ) : null}
    </div>
  )
}

function SessionResults() {
  const session = useSyncExternalStore(subscribeAiSession, readAiSession, readAiSession)
  const currentId = session.current?.id ?? null
  const generation = useQuery({
    queryKey: ['ai', 'generation', currentId],
    enabled: currentId !== null,
    initialData: session.current ?? undefined,
    initialDataUpdatedAt: 0,
    retry: false,
    refetchIntervalInBackground: true,
    queryFn: ({ signal }) => getGeneration(currentId as string, { auth: true, signal }),
    refetchInterval: (query) => {
      if (query.state.error) return false
      const status = query.state.data?.status
      if (status === 'succeeded' || status === 'failed') return false
      return pollMs
    },
  })

  useEffect(() => {
    if (generation.data) syncGeneration(generation.data)
  }, [generation.data])

  const current = generation.data ?? session.current
  const previous = session.previous && session.previous.id !== current?.id ? session.previous : null

  return (
    <>
      {current ? (
        <GenerationView
          generation={current}
          title="Результат"
          pollError={generation.error}
          onRetry={() => void generation.refetch()}
        />
      ) : null}
      {previous ? <GenerationView generation={previous} title="Прошлый результат" pollError={null} /> : null}
    </>
  )
}

function GenerationView({
  generation,
  title,
  pollError,
  onRetry,
}: {
  generation: Generation
  title: string
  pollError: unknown
  onRetry?: () => void
}) {
  const [broken, setBroken] = useState(false)
  useEffect(() => setBroken(false), [generation.result_url])

  if (generation.status === 'succeeded') {
    return (
      <figure className="ai__result">
        <figcaption>{title}</figcaption>
        {generation.result_url && !broken ? (
          <img src={generation.result_url} alt="Результат примерки" onError={() => setBroken(true)} />
        ) : (
          <p className="ai__note">Результат не пришёл.</p>
        )}
      </figure>
    )
  }

  if (generation.status === 'failed' || pollError) {
    const text = generation.status === 'failed' ? generationFailure(generation.error) : errorText(pollError)
    return (
      <div className="ai__result">
        <p className="ai__note">{title}</p>
        <ErrorMessage>{text}</ErrorMessage>
        {pollError && onRetry ? (
          <Button variant="normal" onClick={onRetry}>
            Повторить
          </Button>
        ) : null}
      </div>
    )
  }

  return (
    <p className="ai__wait" role="status" aria-live="polite" aria-busy="true">
      {generation.status === 'running' ? 'Готовим изображение' : 'AI Камера в очереди'}
    </p>
  )
}

function PromptField({
  label,
  hint,
  error,
  ...areaProps
}: { label: string; hint?: string; error?: string } & ComponentProps<'textarea'>) {
  const id = useId()
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedBy = [error ? errorId : '', hint ? hintId : ''].filter(Boolean).join(' ')

  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      <textarea
        {...areaProps}
        id={id}
        className="field__control field__control--area"
        maxLength={1000}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
      />
      {hint ? (
        <p id={hintId} className="field__hint">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="field__error">
          {error}
        </p>
      ) : null}
    </div>
  )
}

function uniqueServiceIds(bookings: BookingPages): string[] {
  const ids = bookings.data?.pages.flatMap((page) => page.items.map((item) => item.service_id)) ?? []
  return [...new Set(ids)]
}

async function loadServices(ids: string[], signal: AbortSignal): Promise<Service[]> {
  if (ids.length === 0) return []
  const found: Service[] = []
  let failure: unknown = null
  for (const id of ids) {
    try {
      found.push(await getService(id, { auth: true, signal }))
    } catch (error) {
      if (signal.aborted) throw error
      if (isApiError(error) && (error.status === 404 || error.status === 422)) continue
      failure = error
    }
  }
  if (found.length === 0 && failure) throw failure
  return found.sort((left, right) => left.name.localeCompare(right.name, 'ru'))
}

function isOpen(generation: Generation | null): boolean {
  return generation !== null && generation.status !== 'succeeded' && generation.status !== 'failed'
}

function quotaLeft(used: number, quota: number): number {
  if (!Number.isFinite(used) || !Number.isFinite(quota)) return 0
  return Math.max(0, quota - used)
}

function moneyText(amount: AiSubscription['price_amount'] | number): string | null {
  if (typeof amount === 'number' && Number.isFinite(amount)) return String(amount)
  if (typeof amount === 'string' && amount.trim() !== '') return amount.trim()
  return null
}

function quotaKind(detail: string): QuotaHold['kind'] {
  return /daily/i.test(detail) ? 'daily' : 'monthly'
}

/** A clock in the 429 body or Retry-After. No date is invented when both are absent. */
function quotaUntil(detail: string, retryAfter: number | null): number | null {
  if (retryAfter != null && retryAfter > 0) return Date.now() + retryAfter * 1000
  const match = detail.match(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?/)
  if (!match) return null
  const at = Date.parse(match[0])
  return Number.isNaN(at) ? null : at
}

function formatWhen(at: number): string {
  return new Intl.DateTimeFormat('ru', { dateStyle: 'medium', timeStyle: 'short' }).format(at)
}

function generationFailure(error: string | null): string {
  const text = error?.trim() ?? ''
  if (text === '') return 'Не удалось сделать примерку.'
  if (text.toLowerCase().startsWith('rejected')) return 'Этот запрос отклонён.'
  if (text === 'AI provider is not configured') return 'Сервис примерки сейчас не настроен.'
  return text
}

function failureText(error: unknown): string {
  if (isApiError(error)) {
    if (error.detail === 'Object storage is not configured') return 'Хранилище фото сейчас не настроено.'
    return error.detail || 'Запрос не выполнен'
  }
  if (error instanceof Error && error.message.trim() !== '') return error.message
  return 'Нет соединения с сервером'
}

function checkoutFailure(error: unknown): string {
  if (!isApiError(error)) return 'Нет соединения с сервером'
  if (error.status === 409 && error.detail === 'The AI subscription is not available') return 'Подписка сейчас недоступна.'
  if (error.status === 429) {
    return error.retryAfter != null && error.retryAfter > 0
      ? `Слишком много попыток. Повторите через ${error.retryAfter} с.`
      : 'Слишком много попыток.'
  }
  return error.detail || 'Не удалось открыть оплату'
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}
