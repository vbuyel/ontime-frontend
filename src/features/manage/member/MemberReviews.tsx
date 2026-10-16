import {
  useInfiniteQuery,
  useQueryClient,
  type InfiniteData,
  type UseInfiniteQueryResult,
} from '@tanstack/react-query'
import { useState } from 'react'
import { reviewsApi } from '@/api/bookings.ts'
import type { Page } from '@/api/http.ts'
import { checkedPageItems } from '@/api/pages.ts'
import { personnelApi } from '@/api/personnel.ts'
import type { PublicReview } from '@/api/types.ts'
import { teamListError } from '@/features/manage/teamForm.ts'
import { formatScore } from '@/features/storefront/format.ts'
import { formatVisitMoment } from '@/features/visits/format.ts'
import { Button } from '@/ui/Button.tsx'
import { ConfirmDialog } from '@/ui/ConfirmDialog.tsx'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { ListCard } from '@/ui/ListCard.tsx'
import { RetryBlock } from '@/ui/RetryBlock.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import { useAsyncAction } from '@/ui/useAsyncAction.ts'

type ReviewPages = UseInfiniteQueryResult<InfiniteData<Page<PublicReview>>, Error>

function useMasterReviews(personnelId: string) {
  return useInfiniteQuery({
    queryKey: ['personnel', personnelId, 'reviews'],
    initialPageParam: null as string | null,
    retry: false,
    queryFn: ({ pageParam, signal }) =>
      personnelApi.listReviews(personnelId, { cursor: pageParam, limit: 20 }, { auth: true, signal }),
    getNextPageParam: (page) => page.next_cursor || undefined,
  })
}

type ReviewsProps = { personnelId: string; timeZone: string | undefined }

export function MemberReviews({ personnelId, timeZone }: ReviewsProps) {
  const [hiding, setHiding] = useState<PublicReview | null>(null)
  const reviews = useMasterReviews(personnelId)
  return (
    <section className="manage__section" aria-labelledby="team-reviews">
      <h2 id="team-reviews">Отзывы</h2>
      <ReviewsBody reviews={reviews} timeZone={timeZone} onHide={setHiding} />
      {hiding ? <HideReviewDialog personnelId={personnelId} review={hiding} onClose={() => setHiding(null)} /> : null}
    </section>
  )
}

type ReviewsBodyProps = {
  reviews: ReviewPages
  timeZone: string | undefined
  onHide: (review: PublicReview) => void
}

function ReviewsBody({ reviews, timeZone, onHide }: ReviewsBodyProps) {
  const items = checkedPageItems(reviews)
  if (reviews.isPending) {
    return (
      <div aria-busy="true" aria-label="Загружаем">
        <Skeleton height={88} />
      </div>
    )
  }
  if ((reviews.isError && !reviews.data) || items === null) {
    const message = reviews.isError && !reviews.data
      ? teamListError(reviews.error, 'Не удалось загрузить отзывы')
      : 'Сервер вернул непонятный ответ'
    return <RetryBlock className="manage__list" message={message} onRetry={() => void reviews.refetch()} />
  }
  if (items.length === 0) return <EmptyState title="Пока нет отзывов" />
  return <ReviewList reviews={reviews} items={items} timeZone={timeZone} onHide={onHide} />
}

function ReviewList({ reviews, items, timeZone, onHide }: ReviewsBodyProps & { items: PublicReview[] }) {
  return (
    <div className="manage__list">
      {items.map((review) => (
        <ReviewCard key={review.id} review={review} timeZone={timeZone} onHide={() => onHide(review)} />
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
  )
}

type ReviewCardProps = { review: PublicReview; timeZone: string | undefined; onHide: () => void }

function ReviewCard({ review, timeZone, onHide }: ReviewCardProps) {
  const moment = timeZone ? formatVisitMoment(review.created_at, timeZone) ?? review.created_at : review.created_at
  return (
    <ListCard title={review.author?.trim() || 'Клиент'} meta={formatScore(review.rating)}>
      {review.comment?.trim() ? <span className="visit-row__line">{review.comment}</span> : null}
      <span className="visit-row__line">{moment}</span>
      <div className="manage__row-actions">
        <Button variant="danger" onClick={onHide}>
          Скрыть отзыв
        </Button>
      </div>
    </ListCard>
  )
}

function useHideReview(personnelId: string, review: PublicReview) {
  const queryClient = useQueryClient()
  return async () => {
    await reviewsApi.hide(review.id, { auth: true })
    await queryClient.invalidateQueries({ queryKey: ['personnel', personnelId, 'reviews'] })
    await queryClient.invalidateQueries({ queryKey: ['storefront', 'reviews', personnelId] })
    await queryClient.invalidateQueries({ queryKey: ['personnel', personnelId] })
    await queryClient.invalidateQueries({ queryKey: ['storefront', 'master', personnelId] })
  }
}

const HIDE_LABELS = { confirmLabel: 'Скрыть отзыв', busyLabel: 'Скрываем…', cancelLabel: 'Не скрывать' }

type HideReviewDialogProps = { personnelId: string; review: PublicReview; onClose: () => void }

function HideReviewDialog({ personnelId, review, onClose }: HideReviewDialogProps) {
  const action = useAsyncAction((failure) => teamListError(failure, 'Отзыв не скрыт'))
  const hideReview = useHideReview(personnelId, review)
  const hide = () => action.run(async () => {
    await hideReview()
    onClose()
  })
  const confirm = { onConfirm: () => void hide(), onClose, cancelFirst: true, errorFirst: true }
  return (
    <ConfirmDialog title="Скрыть отзыв" action={action} {...HIDE_LABELS} {...confirm}>
      <p className="manage__note">Отзыв пропадёт с публичной страницы мастера. Оценка пересчитается.</p>
    </ConfirmDialog>
  )
}
