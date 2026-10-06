import { useQuery, useQueryClient, type InfiniteData, type QueryClient } from '@tanstack/react-query'
import { useEffect, useId, useState, type ComponentProps } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { z } from 'zod'
import { cancelBooking, hideReview, reviewBooking, transitionBooking } from '@/api/bookings.ts'
import { isApiError, type Page } from '@/api/http.ts'
import type { Booking, BookingStatus, Review, Role } from '@/api/types.ts'
import { zodResolver } from '@/auth/zodResolver.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { applyFieldNotice, readFormFailure } from '@/features/entry/form.ts'
import { serviceBookingPath } from '@/features/storefront/format.ts'
import {
  canChangeVisit,
  canConfirmVisit,
  canFinishVisit,
  confirmResultText,
  finishOpensAt,
  isExpiredHold,
  isOwnStaffVisit,
  reviewClosesAt,
  reviewStillAllowed,
} from '@/features/visits/actions.ts'
import {
  rememberReview,
  rememberReviewExists,
  readRememberedReview,
  type RememberedReview,
} from '@/features/visits/reviewMemory.ts'
import { errorText } from '@/features/visits/useVisitFacts.ts'
import { Button } from '@/ui/Button.tsx'
import { Dialog } from '@/ui/Dialog.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'

const windowEndedDetail = 'The confirmation window for this booking has ended'
const holdExpiredDetail = 'The hold on this booking has expired'
const alreadyReviewedDetail = 'This visit has already been reviewed'
const cardMissingDetail = 'Save a card before this booking can be confirmed'

const cancelSchema = z.object({
  reason: z.string().trim().max(500, 'Причина не длиннее 500 символов'),
})

const reviewSchema = z.object({
  rating: z.enum(['1', '2', '3', '4', '5'], { error: 'Поставьте оценку от 1 до 5' }),
  comment: z.string().trim().max(2000, 'Комментарий не длиннее 2000 символов'),
})

type CancelValues = z.infer<typeof cancelSchema>
type ReviewValues = z.infer<typeof reviewSchema>

const ratings = ['1', '2', '3', '4', '5'] as const

function isBookingPages(value: unknown): value is InfiniteData<Page<Booking>> {
  return typeof value === 'object' && value !== null && 'pages' in value && Array.isArray(value.pages)
}

function publishBooking(queryClient: QueryClient, booking: Booking) {
  queryClient.setQueryData(['booking', booking.id], booking)
  queryClient.setQueriesData({ queryKey: ['bookings'] }, (current) => {
    if (!isBookingPages(current)) return current
    return {
      ...current,
      pages: current.pages.map((page) => ({
        ...page,
        items: page.items.map((item) => (item.id === booking.id ? { ...item, ...booking } : item)),
      })),
    }
  })
  void queryClient.invalidateQueries({ queryKey: ['bookings'] })
}

function publishReview(queryClient: QueryClient, review: Review) {
  rememberReview(review)
  queryClient.setQueryData(['booking-review', review.booking_id], review)
  if (review.personnel_id === '') return
  void queryClient.invalidateQueries({ queryKey: ['personnel', review.personnel_id] })
  void queryClient.invalidateQueries({ queryKey: ['storefront', 'master', review.personnel_id] })
  void queryClient.invalidateQueries({ queryKey: ['storefront', 'reviews', review.personnel_id] })
}

function useNow(deadline: number | null): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (deadline === null || deadline <= Date.now()) return
    const timer = window.setTimeout(() => setNow(Date.now()), deadline - Date.now() + 20)
    return () => window.clearTimeout(timer)
  }, [deadline, now])
  return now
}

function useRememberedReview(bookingId: string): RememberedReview | null {
  const queryClient = useQueryClient()
  const review = useQuery({
    queryKey: ['booking-review', bookingId],
    queryFn: () => readRememberedReview(bookingId),
    initialData: () => readRememberedReview(bookingId),
    staleTime: Infinity,
  })

  useEffect(() => {
    const key = `ontime.review.${bookingId}`
    function onStorage(event: StorageEvent) {
      if (event.key !== key) return
      queryClient.setQueryData(['booking-review', bookingId], readRememberedReview(bookingId))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [bookingId, queryClient])

  return review.data ?? null
}

/**
 * Pay is never a separate button: the card is saved while booking.
 * Complete and no-show: the master on their own confirmed visit, or an admin on any confirmed visit, after it has started.
 */
export function VisitActions({ booking, role }: { booking: Booking; role: Role | undefined }) {
  const auth = useAuth()
  const queryClient = useQueryClient()
  const remembered = useRememberedReview(booking.id)
  const confirmAt = booking.held_until ? Date.parse(booking.held_until) : null
  const reviewAt = reviewClosesAt(booking.end)
  const finishAt = finishOpensAt(booking)
  const nextDeadline = [confirmAt, reviewAt, finishAt].filter(
    (value): value is number => value !== null && !Number.isNaN(value) && value > Date.now(),
  )
  const now = useNow(nextDeadline.length > 0 ? Math.min(...nextDeadline) : null)
  const [dialog, setDialog] = useState<'cancel' | 'review' | 'hide' | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)

  if (!role) return null

  const own = role !== 'customer' || auth.user?.customer_id === booking.customer_id
  const movable = own && canChangeVisit(role, booking.status)
  const showConfirm = canConfirmVisit(role, booking, now)
  const showReview = own && role === 'customer' && booking.status === 'completed' && !remembered && reviewStillAllowed(booking.end, now)
  const showHide = role === 'admin' && remembered?.status === 'published' && remembered.id !== null
  const showAgain = isExpiredHold(booking)
  const reviewedNote = role === 'customer' && remembered !== null
  const showFinish = canFinishVisit(role, booking, auth.user?.personnel_id, now)
  const opensAt = finishOpensAt(booking)
  const finishLater =
    opensAt !== null &&
    opensAt > now &&
    (role === 'admin' || (role === 'staff' && isOwnStaffVisit(auth.user?.personnel_id, booking)))

  if (!movable && !showConfirm && !showReview && !showHide && !showAgain && !reviewedNote && !notice && !showFinish && !finishLater) {
    return null
  }

  async function confirm() {
    if (confirming) return
    setConfirming(true)
    setNotice(null)
    try {
      const updated = await transitionBooking(booking.id, 'confirmed', { auth: true })
      publishBooking(queryClient, updated)
      setNotice(confirmResultText(updated))
    } catch (error) {
      void queryClient.invalidateQueries({ queryKey: ['booking', booking.id] })
      void queryClient.invalidateQueries({ queryKey: ['bookings'] })
      setNotice(confirmErrorText(error))
    } finally {
      setConfirming(false)
    }
  }

  return (
    <div className="visit-actions">
      {notice ? <ErrorMessage>{notice}</ErrorMessage> : null}
      {reviewedNote ? <p className="visits__note">Отзыв уже оставлен.</p> : null}
      {finishLater ? <p className="visits__note">Завершить можно после начала визита.</p> : null}
      {showFinish ? <VisitFinishButtons booking={booking} /> : null}
      {showConfirm || movable || showReview || showHide || showAgain ? (
      <div className="visit-actions__row">
        {showConfirm ? (
          <Button variant="primary" disabled={confirming} aria-busy={confirming || undefined} onClick={() => void confirm()}>
            {confirming ? 'Подтверждаем…' : 'Подтвердить'}
          </Button>
        ) : null}
        {movable ? (
          <Link className="button button--normal" to={`/visits/${booking.id}/reschedule`}>
            Перенести
          </Link>
        ) : null}
        {movable ? (
          <Button variant="danger" onClick={() => setDialog('cancel')}>
            Отменить
          </Button>
        ) : null}
        {showReview ? (
          <Button variant="normal" onClick={() => setDialog('review')}>
            Оставить отзыв
          </Button>
        ) : null}
        {showHide ? (
          <Button variant="danger" onClick={() => setDialog('hide')}>
            Скрыть отзыв
          </Button>
        ) : null}
        {showAgain ? (
          <Link className="button button--primary" to={serviceBookingPath(booking.organization_id, booking.service_id)}>
            Записаться снова
          </Link>
        ) : null}
      </div>
      ) : null}
      {dialog === 'cancel' ? (
        <CancelDialog
          bookingId={booking.id}
          onClose={() => setDialog(null)}
          onSaved={(updated) => {
            publishBooking(queryClient, updated)
            setDialog(null)
            setNotice(null)
          }}
        />
      ) : null}
      {dialog === 'review' ? (
        <ReviewDialog
          bookingId={booking.id}
          onClose={() => setDialog(null)}
          onSaved={(review) => {
            publishReview(queryClient, review)
            setDialog(null)
          }}
          onAlreadyReviewed={() => {
            rememberReviewExists(booking.id)
            queryClient.setQueryData(['booking-review', booking.id], readRememberedReview(booking.id))
            setDialog(null)
          }}
        />
      ) : null}
      {dialog === 'hide' && remembered?.id ? (
        <HideDialog
          reviewId={remembered.id}
          onClose={() => setDialog(null)}
          onSaved={(review) => {
            publishReview(queryClient, review)
            setDialog(null)
          }}
        />
      ) : null}
    </div>
  )
}

export function VisitFinishButtons({ booking }: { booking: Booking }) {
  const queryClient = useQueryClient()
  const [pending, setPending] = useState<Extract<BookingStatus, 'completed' | 'no_show'> | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  async function finish(status: 'completed' | 'no_show') {
    if (pending) return
    setPending(status)
    setNotice(null)
    try {
      const updated = await transitionBooking(booking.id, status, { auth: true })
      publishBooking(queryClient, updated)
      if (updated.status !== status) {
        setNotice(updated.status === 'cancelled' ? 'Запись отменена и не завершена.' : 'Статус визита не изменился.')
      }
    } catch (error) {
      void queryClient.invalidateQueries({ queryKey: ['booking', booking.id] })
      void queryClient.invalidateQueries({ queryKey: ['bookings'] })
      setNotice(finishErrorText(error))
    } finally {
      setPending(null)
    }
  }

  return (
    <div className="visit-actions">
      {notice ? <ErrorMessage>{notice}</ErrorMessage> : null}
      <div className="visit-actions__row">
        <Button
          variant="normal"
          disabled={pending !== null}
          aria-busy={pending === 'completed' || undefined}
          onClick={() => void finish('completed')}
        >
          {pending === 'completed' ? 'Завершаем…' : 'Завершить'}
        </Button>
        <Button
          variant="danger"
          disabled={pending !== null}
          aria-busy={pending === 'no_show' || undefined}
          onClick={() => void finish('no_show')}
        >
          {pending === 'no_show' ? 'Отмечаем…' : 'Не пришёл'}
        </Button>
      </div>
    </div>
  )
}

function finishErrorText(error: unknown): string {
  if (!isApiError(error) || error.status === 0) return 'Нет соединения с сервером'
  if (error.status === 403 || error.status === 404) return 'Эта запись вам недоступна.'
  const detail = error.detail.trim()
  if (/before it starts|has not started|not started yet/i.test(detail)) return 'Визит ещё не начался.'
  return detail || 'Запрос не выполнен'
}

function confirmationRefusal(detail: string): string | null {
  const text = detail.trim()
  if (
    text === windowEndedDetail ||
    text === holdExpiredDetail ||
    text.includes('has expired') ||
    text.includes('confirmation window') ||
    text.includes("Cannot change 'expired'") ||
    text.includes('Cannot change "expired"')
  ) {
    return 'Срок подтверждения вышел. Запись не подтверждена.'
  }
  return null
}

function confirmErrorText(error: unknown): string {
  if (!isApiError(error) || error.status === 0) return 'Нет соединения с сервером'
  const missed = confirmationRefusal(error.detail)
  if (missed) return missed
  if (error.detail === cardMissingDetail) return 'Сначала нужно сохранить карту. Запись не подтверждена.'
  return error.detail || 'Запись не подтверждена.'
}

function CancelDialog({
  bookingId,
  onClose,
  onSaved,
}: {
  bookingId: string
  onClose: () => void
  onSaved: (booking: Booking) => void
}) {
  const [notice, setNotice] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const form = useForm<CancelValues>({
    resolver: zodResolver(cancelSchema),
    defaultValues: { reason: '' },
  })

  async function submit(values: CancelValues) {
    if (pending) return
    setPending(true)
    setNotice(null)
    try {
      const reason = values.reason.trim()
      const updated = await cancelBooking(bookingId, reason === '' ? {} : { reason }, { auth: true })
      onSaved(updated)
    } catch (error) {
      setPending(false)
      const failure = readFormFailure(error)
      if (failure.kind === 'fields' && applyFieldNotice(form, failure.fields)) return
      setNotice(failure.kind === 'text' ? failure.text : errorText(error))
    }
  }

  return (
    <Dialog title="Отменить запись" pending={pending} onClose={onClose}>
      <form noValidate onSubmit={form.handleSubmit(submit)}>
        {notice ? <ErrorMessage>{notice}</ErrorMessage> : null}
        <NoteField
          label="Причина"
          hint="Можно не указывать"
          error={form.formState.errors.reason?.message}
          {...form.register('reason')}
        />
        <div className="dialog__actions">
          <Button type="button" variant="quiet" disabled={pending} onClick={onClose}>
            Не отменять
          </Button>
          <Button type="submit" variant="danger" disabled={pending} aria-busy={pending || undefined}>
            {pending ? 'Отменяем…' : 'Отменить'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

function ReviewDialog({
  bookingId,
  onClose,
  onSaved,
  onAlreadyReviewed,
}: {
  bookingId: string
  onClose: () => void
  onSaved: (review: Review) => void
  onAlreadyReviewed: () => void
}) {
  const [notice, setNotice] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const form = useForm<ReviewValues>({
    resolver: zodResolver(reviewSchema),
    defaultValues: { rating: undefined, comment: '' },
  })
  const ratingError = form.formState.errors.rating?.message

  async function submit(values: ReviewValues) {
    if (pending) return
    setPending(true)
    setNotice(null)
    try {
      const comment = values.comment.trim()
      const review = await reviewBooking(
        bookingId,
        comment === '' ? { rating: Number(values.rating) } : { rating: Number(values.rating), comment },
        { auth: true },
      )
      onSaved(review)
    } catch (error) {
      setPending(false)
      if (isApiError(error) && (error.status === 409 || error.detail === alreadyReviewedDetail)) {
        onAlreadyReviewed()
        return
      }
      if (isApiError(error) && error.detail.startsWith('Reviews are accepted for')) {
        setNotice('Отзыв можно оставить не позже двух дней после конца визита.')
        return
      }
      if (isApiError(error) && error.detail === 'Only a completed visit can be reviewed') {
        setNotice('Отзыв можно оставить только по завершённому визиту.')
        return
      }
      const failure = readFormFailure(error)
      if (failure.kind === 'fields' && applyFieldNotice(form, failure.fields)) return
      setNotice(failure.kind === 'text' ? failure.text : errorText(error))
    }
  }

  return (
    <Dialog title="Отзыв" pending={pending} onClose={onClose}>
      <form noValidate onSubmit={form.handleSubmit(submit)}>
        {notice ? <ErrorMessage>{notice}</ErrorMessage> : null}
        <fieldset className="rating">
          <legend className="field__label">Оценка</legend>
          {ratings.map((score) => (
            <label key={score} className="rating__choice">
              <input type="radio" value={score} {...form.register('rating')} />
              <span>{score}</span>
            </label>
          ))}
        </fieldset>
        {ratingError ? <p className="field__error">{ratingError}</p> : null}
        <NoteField
          label="Комментарий"
          hint="Можно не указывать"
          error={form.formState.errors.comment?.message}
          {...form.register('comment')}
        />
        <div className="dialog__actions">
          <Button type="button" variant="quiet" disabled={pending} onClick={onClose}>
            Не отправлять
          </Button>
          <Button type="submit" variant="primary" disabled={pending} aria-busy={pending || undefined}>
            {pending ? 'Отправляем…' : 'Отправить отзыв'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

function HideDialog({
  reviewId,
  onClose,
  onSaved,
}: {
  reviewId: string
  onClose: () => void
  onSaved: (review: Review) => void
}) {
  const [notice, setNotice] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function hide() {
    if (pending) return
    setPending(true)
    setNotice(null)
    try {
      const review = await hideReview(reviewId, { auth: true })
      onSaved(review)
    } catch (error) {
      setPending(false)
      setNotice(errorText(error))
    }
  }

  return (
    <Dialog title="Скрыть отзыв" pending={pending} onClose={onClose}>
      {notice ? <ErrorMessage>{notice}</ErrorMessage> : null}
      <p className="visits__note">Отзыв пропадёт с публичной страницы мастера. Оценка пересчитается.</p>
      <div className="dialog__actions">
        <Button type="button" variant="quiet" disabled={pending} onClick={onClose}>
          Не скрывать
        </Button>
        <Button type="button" variant="danger" disabled={pending} aria-busy={pending || undefined} onClick={() => void hide()}>
          {pending ? 'Скрываем…' : 'Скрыть отзыв'}
        </Button>
      </div>
    </Dialog>
  )
}

function NoteField({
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
