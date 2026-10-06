import { useInfiniteQuery, useQuery, type UseInfiniteQueryResult, type InfiniteData } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { getBookingQuote } from '@/api/bookings.ts'
import type { Page } from '@/api/http.ts'
import { listCustomers } from '@/api/customers.ts'
import { listServices } from '@/api/services.ts'
import type { Customer, PaymentBreakdown, PaymentType, Personnel, Service, Slot } from '@/api/types.ts'
import { missingStripeKey, paymentDisclaimer, paymentOptions } from '@/features/booking/copy.ts'
import { customerSearch } from '@/features/booking/query.ts'
import { stripePublishableKey } from '@/features/booking/stripe.ts'
import { addDays, formatClock, formatDayLabel, mondayOf } from '@/features/booking/time.ts'
import { ClientDialog } from '@/features/clients/ClientDialog.tsx'
import { customerName, formatMoney } from '@/features/visits/format.ts'
import { formatDuration, formatPrice } from '@/features/storefront/format.ts'
import { ServiceFindBar } from '@/features/storefront/ServiceFindBar.tsx'
import { findServices, type ServiceSort } from '@/features/storefront/serviceFind.ts'
import { Button } from '@/ui/Button.tsx'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import { TextField } from '@/ui/TextField.tsx'
import { isApiError } from '@/api/http.ts'

export function errorText(error: unknown): string {
  if (isApiError(error)) return error.detail
  return 'Нет соединения с сервером'
}

function useDebounced(value: string): string {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), 300)
    return () => window.clearTimeout(timer)
  }, [value])
  return debounced
}

type Pages<T> = UseInfiniteQueryResult<InfiniteData<Page<T>>, Error>

function PageBody<T extends { id: string }>({
  query,
  emptyTitle,
  emptyText,
  accept,
  renderItem,
}: {
  query: Pages<T>
  emptyTitle: string
  emptyText?: string
  accept?: (item: T) => boolean
  renderItem: (item: T) => ReactNode
}) {
  if (query.isLoading) {
    return (
      <div className="book__list" aria-busy="true" aria-label="Загружаем">
        <Skeleton height={72} />
        <Skeleton height={72} />
      </div>
    )
  }

  if (query.isError && !query.data) {
    return (
      <div className="book__list">
        <ErrorMessage>{errorText(query.error)}</ErrorMessage>
        <Button variant="normal" onClick={() => void query.refetch()}>
          Повторить
        </Button>
      </div>
    )
  }

  const items = (query.data?.pages.flatMap((page) => page.items) ?? []).filter((item) => !accept || accept(item))
  if (items.length === 0) {
    if (query.isError) {
      return (
        <div className="book__list">
          <ErrorMessage>{errorText(query.error)}</ErrorMessage>
          <Button variant="normal" onClick={() => void query.refetch()}>
            Повторить
          </Button>
        </div>
      )
    }
    return <EmptyState title={emptyTitle} text={emptyText} />
  }

  return (
    <div className="book__list">
      {items.map((item) => renderItem(item))}
      {query.isFetchNextPageError ? <ErrorMessage>{errorText(query.error)}</ErrorMessage> : null}
      {query.hasNextPage ? (
        <Button variant="normal" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
          {query.isFetchingNextPage ? 'Загружаем…' : 'Показать ещё'}
        </Button>
      ) : null}
    </div>
  )
}

export function ServiceStep({
  orgId,
  onlyIds,
  onPick,
}: {
  orgId: string
  onlyIds: string[] | null
  onPick: (service: Service) => void
}) {
  const [draft, setDraft] = useState('')
  const [durationMax, setDurationMax] = useState<number | null>(null)
  const [priceMax, setPriceMax] = useState<number | null>(null)
  const [sort, setSort] = useState<ServiceSort>('price')
  const debounced = useDebounced(draft)
  const q = debounced.trim()
  const waiting = draft.trim() !== q

  const services = useInfiniteQuery({
    queryKey: ['booking', 'services', orgId, q],
    enabled: orgId !== '',
    initialPageParam: null as string | null,
    retry: false,
    queryFn: ({ pageParam, signal }) =>
      listServices(
        { organization_id: orgId, active: true, q: q || undefined, cursor: pageParam, limit: 50 },
        { auth: true, signal },
      ),
    getNextPageParam: (page) => page.next_cursor ?? undefined,
  })

  const loaded = services.data?.pages.flatMap((page) => page.items) ?? []
  const items = findServices(loaded, {
    durationMax,
    priceMax,
    sort,
    accept: onlyIds ? (service) => onlyIds.includes(service.id) : undefined,
  })
  const filtered = Boolean(q) || durationMax != null || priceMax != null || Boolean(onlyIds)

  return (
    <div className="book__stack">
      <ServiceFindBar
        className="book__find"
        query={draft}
        onQuery={setDraft}
        durationMax={durationMax}
        priceMax={priceMax}
        sort={sort}
        onApply={({ durationMax: nextDuration, priceMax: nextPrice, sort: nextSort }) => {
          setDurationMax(nextDuration)
          setPriceMax(nextPrice)
          setSort(nextSort)
        }}
      />
      {waiting || services.isLoading ? (
        <div className="book__list" aria-busy="true" aria-label="Загружаем">
          <Skeleton height={72} />
          <Skeleton height={72} />
        </div>
      ) : services.isError && !services.data ? (
        <div className="book__list">
          <ErrorMessage>{errorText(services.error)}</ErrorMessage>
          <Button variant="normal" onClick={() => void services.refetch()}>
            Повторить
          </Button>
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title={filtered ? 'Ничего не найдено' : 'Пока нет услуг'}
          text={
            filtered
              ? onlyIds && !q && durationMax == null && priceMax == null
                ? 'У вас пока нет своих услуг.'
                : 'Нет услуг с таким названием, длительностью или ценой. Смените поиск или фильтр.'
              : 'Организация ещё не добавила услуги.'
          }
        />
      ) : (
        <div className="book__list">
          {items.map((service) => (
            <button key={service.id} type="button" className="pick" onClick={() => onPick(service)}>
              <span className="pick__title">{service.name}</span>
              <span className="pick__meta">
                {formatDuration(service.duration_minutes)} · {formatPrice(service.cost, service.currency)}
              </span>
            </button>
          ))}
          {services.isFetchNextPageError ? <ErrorMessage>{errorText(services.error)}</ErrorMessage> : null}
          {services.hasNextPage ? (
            <Button variant="normal" disabled={services.isFetchingNextPage} onClick={() => void services.fetchNextPage()}>
              {services.isFetchingNextPage ? 'Загружаем…' : 'Показать ещё'}
            </Button>
          ) : null}
        </div>
      )}
    </div>
  )
}

export function PathStep({ onService, onMaster }: { onService: () => void; onMaster: () => void }) {
  return (
    <div className="book__list">
      <button type="button" className="pick" onClick={onService}>
        <span className="pick__title">С услуги</span>
        <span className="pick__meta">Сначала услуга, затем мастер</span>
      </button>
      <button type="button" className="pick" onClick={onMaster}>
        <span className="pick__title">С мастера</span>
        <span className="pick__meta">Сначала мастер, затем его услуга</span>
      </button>
    </div>
  )
}

export function MasterStep({
  people,
  loading,
  error,
  onRetry,
  onPick,
}: {
  people: Personnel[]
  loading: boolean
  error: unknown
  onRetry: () => void
  onPick: (person: Personnel) => void
}) {
  if (loading) {
    return (
      <div className="book__list" aria-busy="true" aria-label="Загружаем">
        <Skeleton height={72} />
        <Skeleton height={72} />
      </div>
    )
  }
  if (error) {
    return (
      <div className="book__list">
        <ErrorMessage>{errorText(error)}</ErrorMessage>
        <Button variant="normal" onClick={onRetry}>
          Повторить
        </Button>
      </div>
    )
  }
  if (people.length === 0) {
    return <EmptyState title="Нет мастера для этой услуги" text="Услугу ещё не закрепили за мастером." />
  }
  return (
    <div className="book__list">
      {people.map((person) => (
        <button key={person.id} type="button" className="pick" onClick={() => onPick(person)}>
          <span className="pick__title">{person.name}</span>
        </button>
      ))}
    </div>
  )
}

export function CustomerStep({ onPick }: { onPick: (customer: Customer) => void }) {
  const [draft, setDraft] = useState('')
  const [creating, setCreating] = useState(false)
  const debounced = useDebounced(draft)
  const search = customerSearch(debounced)
  const waiting = draft.trim() !== '' && draft.trim() !== debounced.trim()
  const phoneDraft = customerSearch(draft)?.phone

  const customers = useInfiniteQuery({
    queryKey: ['booking', 'customers', search?.phone ?? '', search?.q ?? ''],
    enabled: search !== null,
    initialPageParam: null as string | null,
    retry: false,
    queryFn: ({ pageParam, signal }) =>
      listCustomers({ phone: search?.phone, q: search?.q, cursor: pageParam, limit: 50 }, { auth: true, signal }),
    getNextPageParam: (page) => page.next_cursor ?? undefined,
  })

  return (
    <div className="book__stack">
      <TextField
        label="Имя или телефон"
        type="search"
        value={draft}
        autoComplete="off"
        onChange={(event) => setDraft(event.target.value)}
      />
      <Button variant="normal" onClick={() => setCreating(true)}>
        Новый клиент
      </Button>
      {draft.trim() === '' ? (
        <EmptyState title="Введите имя или телефон" />
      ) : waiting || customers.isLoading ? (
        <div className="book__list" aria-busy="true" aria-label="Ищем">
          <Skeleton height={72} />
        </div>
      ) : (
        <PageBody
          query={customers}
          emptyTitle="Никого не найдено"
          renderItem={(customer) => (
            <button key={customer.id} type="button" className="pick" onClick={() => onPick(customer)}>
              <span className="pick__title">{customerName(customer)}</span>
              <span className="pick__meta">{customer.phone}</span>
            </button>
          )}
        />
      )}
      {creating ? (
        <ClientDialog
          customer={null}
          initial={phoneDraft ? { phone: draft.trim() } : undefined}
          onClose={() => setCreating(false)}
          onSaved={(customer) => {
            setCreating(false)
            onPick(customer)
          }}
        />
      ) : null}
    </div>
  )
}

export function DayStep({
  today,
  selected,
  onPick,
}: {
  today: string
  selected: string | null
  onPick: (day: string) => void
}) {
  const [weekStart, setWeekStart] = useState(() => mondayOf(selected && selected >= today ? selected : today))
  const days = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index))
  const canGoBack = weekStart > mondayOf(today)

  return (
    <div className="book__stack">
      <div className="book__week">
        <Button variant="quiet" disabled={!canGoBack} onClick={() => setWeekStart((current) => addDays(current, -7))}>
          Предыдущая неделя
        </Button>
        <Button variant="quiet" onClick={() => setWeekStart((current) => addDays(current, 7))}>
          Следующая неделя
        </Button>
      </div>
      <div className="book__list">
        {days.map((day) => {
          const past = day < today
          const label = formatDayLabel(day) ?? day
          return (
            <button
              key={day}
              type="button"
              className="pick"
              disabled={past}
              aria-pressed={day === selected}
              onClick={() => onPick(day)}
            >
              <span className="pick__title">
                {label}
                {day === today ? ' · сегодня' : ''}
              </span>
              {past ? <span className="pick__meta">Этот день уже прошёл</span> : null}
            </button>
          )
        })}
      </div>
      <p className="book__note">Дни идут по календарю организации. Прошедшие дни выбрать нельзя.</p>
    </div>
  )
}

export function SlotStep({
  slots,
  loading,
  error,
  onRetry,
  people,
  peopleLoading,
  peopleError,
  onRetryPeople,
  timeZone,
  personnelId,
  selectedStart = null,
  onPick,
}: {
  slots: Slot[]
  loading: boolean
  error: unknown
  onRetry: () => void
  people: Personnel[] | undefined
  peopleLoading: boolean
  peopleError: unknown
  onRetryPeople: () => void
  timeZone: string
  personnelId: string | null
  selectedStart?: string | null
  onPick: (slot: Slot) => void
}) {
  const visible = slots
    .filter((slot) => personnelId !== null && slot.personnel_id === personnelId)
    .sort((a, b) => a.start.localeCompare(b.start) || a.personnel_id.localeCompare(b.personnel_id))

  return (
    <div className="book__stack">
      {peopleError ? (
        <div className="book__list">
          <ErrorMessage>{errorText(peopleError)}</ErrorMessage>
          <Button variant="normal" onClick={onRetryPeople}>
            Повторить
          </Button>
        </div>
      ) : null}
      {personnelId === null && !peopleLoading && !peopleError ? (
        <EmptyState title="Сначала выберите мастера" />
      ) : loading || peopleLoading ? (
        <div className="book__list" aria-busy="true" aria-label="Загружаем">
          <Skeleton height={72} />
          <Skeleton height={72} />
        </div>
      ) : error ? (
        <div className="book__list">
          <ErrorMessage>{errorText(error)}</ErrorMessage>
          <Button variant="normal" onClick={onRetry}>
            Повторить
          </Button>
        </div>
      ) : visible.length === 0 ? (
        <EmptyState title="В этот день нет свободного времени" />
      ) : (
        <div className="book__list">
          {visible.map((slot) => {
            const start = formatClock(slot.start, timeZone)
            const end = formatClock(slot.end, timeZone)
            const found = people?.find((person) => person.id === slot.personnel_id)?.name.trim()
            const name = peopleError || peopleLoading ? null : found || 'Мастер'
            const when = start && end ? `${start}–${end}` : 'Время организации неизвестно'
            return (
              <button
                key={`${slot.personnel_id}-${slot.start}`}
                type="button"
                className="pick"
                aria-pressed={
                  selectedStart !== null ? Date.parse(slot.start) === Date.parse(selectedStart) : undefined
                }
                onClick={() => onPick(slot)}
              >
                <span className="pick__title">{when}</span>
                {name ? (
                  <span className="pick__meta">{name}</span>
                ) : peopleError ? null : (
                  <Skeleton width={120} height={20} />
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

export type PaySummary = {
  service: string | null
  day: string | null
  time: string | null
  master: string | null
  price: string | null
}

function useBookingQuote(serviceAmount: string | null, currency: string | null, scenario: PaymentType) {
  return useQuery({
    queryKey: ['booking-quote', serviceAmount, currency, scenario],
    enabled: serviceAmount !== null && serviceAmount !== '',
    retry: false,
    staleTime: 60_000,
    queryFn: ({ signal }) =>
      getBookingQuote(
        {
          service_amount: serviceAmount!,
          scenario,
          currency: currency || undefined,
        },
        { auth: true, signal },
      ),
  })
}

function QuoteAmounts({ quote }: { quote: PaymentBreakdown }) {
  const currency = quote.currency
  const onSite = Number.parseFloat(quote.on_site_amount)
  const showOnSite = Number.isFinite(onSite) && onSite > 0
  return (
    <dl className="book-paydue">
      <div className="book-paydue__row book-paydue__row--accent">
        <dt>Комиссия</dt>
        <dd>{formatMoney(quote.platform_fee_amount, currency)}</dd>
      </div>
      <div className="book-paydue__row">
        <dt>Онлайн сейчас</dt>
        <dd>{formatMoney(quote.total_online_amount, currency)}</dd>
      </div>
      {showOnSite ? (
        <div className="book-paydue__row">
          <dt>В организации</dt>
          <dd>{formatMoney(quote.on_site_amount, currency)}</dd>
        </div>
      ) : null}
    </dl>
  )
}

export function PayStep({
  summary,
  serviceAmount,
  currency,
  priceError,
  onRetryPrice,
  paymentType,
  pending,
  onSelect,
  onSubmit,
}: {
  summary: PaySummary
  serviceAmount: string | null
  currency: string | null
  priceError: string | null
  onRetryPrice: () => void
  paymentType: PaymentType | null
  pending: boolean
  onSelect: (type: PaymentType) => void
  onSubmit: () => void
}) {
  const blocked = paymentType !== null && stripePublishableKey() === ''
  const label = pending ? 'Записываем…' : 'Перейти к карте'
  const selected = paymentOptions.find((option) => option.type === paymentType)
  const quoteOnSite = useBookingQuote(serviceAmount, currency, 'on_site')
  const quotePrepaid = useBookingQuote(serviceAmount, currency, 'prepaid')
  const quoteByType = { on_site: quoteOnSite, prepaid: quotePrepaid } as const
  const selectedQuote = paymentType ? quoteByType[paymentType] : null
  const quoteBusy = Boolean(serviceAmount) && (quoteOnSite.isLoading || quotePrepaid.isLoading)
  const quoteFailed =
    selectedQuote?.error ??
    (quoteOnSite.isError && quotePrepaid.isError ? (quoteOnSite.error ?? quotePrepaid.error) : null)

  return (
    <div className="book__stack book__pay">
      {priceError ? (
        <div className="book__list">
          <ErrorMessage>{priceError}</ErrorMessage>
          <Button variant="normal" onClick={onRetryPrice}>
            Повторить
          </Button>
        </div>
      ) : (
        <div className="book-summary">
          {summary.service ? (
            <div className="book-summary__head">
              <p className="book-summary__service">{summary.service}</p>
              {summary.price ? <p className="book-summary__price">{summary.price}</p> : <Skeleton height={20} width={120} />}
            </div>
          ) : (
            <Skeleton height={48} />
          )}
          <dl className="book-summary__meta">
            {summary.day ? (
              <>
                <dt>День</dt>
                <dd>{summary.day}</dd>
              </>
            ) : null}
            {summary.time ? (
              <>
                <dt>Время</dt>
                <dd>{summary.time}</dd>
              </>
            ) : null}
            {summary.master ? (
              <>
                <dt>Мастер</dt>
                <dd>{summary.master}</dd>
              </>
            ) : null}
          </dl>
        </div>
      )}

      {blocked ? <ErrorMessage>{missingStripeKey}</ErrorMessage> : null}

      <fieldset className="book__stack">
        <legend className="book__legend">Способ оплаты</legend>
        {paymentOptions.map((option) => {
          const quote = quoteByType[option.type]
          const fee =
            quote.isSuccess && quote.data
              ? `Комиссия ${formatMoney(quote.data.platform_fee_amount, quote.data.currency)}`
              : null
          return (
            <label key={option.type} className={paymentType === option.type ? 'choice choice--selected' : 'choice'}>
              <input
                type="radio"
                name="payment_type"
                value={option.type}
                checked={paymentType === option.type}
                onChange={() => onSelect(option.type)}
              />
              <span className="choice__body">
                <span className="choice__title">{option.title}</span>
                <span className="choice__text">{option.subtitle}</span>
                {fee ? <span className="choice__amount">{fee}</span> : quote.isLoading ? <Skeleton height={16} width={140} /> : null}
              </span>
            </label>
          )
        })}
      </fieldset>

      {quoteFailed ? (
        <div className="book__list">
          <ErrorMessage>{errorText(quoteFailed)}</ErrorMessage>
          <Button
            variant="normal"
            onClick={() => {
              void quoteOnSite.refetch()
              void quotePrepaid.refetch()
            }}
          >
            Повторить расчёт
          </Button>
        </div>
      ) : null}

      {selectedQuote?.isSuccess && selectedQuote.data ? (
        <div className="book-paydue-card">
          <p className="book-paydue-card__label">К холду по выбранному способу</p>
          <QuoteAmounts quote={selectedQuote.data} />
        </div>
      ) : paymentType && quoteBusy ? (
        <Skeleton height={72} />
      ) : null}

      {selected ? (
        <details className="book__details">
          <summary>Как это работает</summary>
          <p>{selected.detail}</p>
        </details>
      ) : null}

      <details className="book__details">
        <summary>О сроках</summary>
        <p>{paymentDisclaimer}</p>
      </details>

      <Button type="button" variant="primary" disabled={pending || blocked || paymentType === null} onClick={onSubmit}>
        {label}
      </Button>
    </div>
  )
}
