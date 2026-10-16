import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { organizationsApi } from '@/api/organizations.ts'
import { personnelApi } from '@/api/personnel.ts'
import type { Personnel, PortfolioItem, PublicReview } from '@/api/types.ts'
import { formatRating, formatScore, personnelBookingPath } from '@/features/storefront/format.ts'
import {
  CursorList,
  QueryAlert,
  SalonMissing,
  StorefrontFrame,
  isMissing,
  organizationFallback,
  useCursorQuery,
} from '@/features/storefront/parts.tsx'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { ListCard } from '@/ui/ListCard.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'

const PAGE_LIMIT = 50

function useMasterWork(id: string, enabled: boolean) {
  const portfolio = useQuery({
    queryKey: ['storefront', 'portfolio', id],
    enabled,
    retry: false,
    queryFn: ({ signal }) => personnelApi.listPortfolio(id, { signal }),
  })
  const reviews = useCursorQuery<PublicReview>(
    ['storefront', 'reviews', id],
    (cursor, signal) => personnelApi.listReviews(id, { cursor, limit: PAGE_LIMIT }, { signal }),
    enabled,
  )
  return { portfolio, reviews }
}

function useMasterData(orgId: string, id: string) {
  const organization = useQuery({
    queryKey: ['storefront', 'organization', orgId],
    enabled: orgId !== '',
    retry: false,
    queryFn: ({ signal }) => organizationsApi.getById(orgId, { signal }),
  })
  const personnel = useQuery({
    queryKey: ['storefront', 'master', id],
    enabled: id !== '',
    retry: false,
    queryFn: ({ signal }) => personnelApi.getById(id, { signal }),
  })
  const belongsHere = personnel.isSuccess && personnel.data.organization_id === organization.data?.id
  return { organization, personnel, belongsHere, ...useMasterWork(id, belongsHere) }
}

type Data = ReturnType<typeof useMasterData>

/** The master is still loading, failed, or is not part of this organization. */
type FallbackProps = { orgId: string; salon?: string; personnel: Data['personnel'] }

function MasterLoading({ orgId }: { orgId: string }) {
  return (
    <StorefrontFrame>
      <BackToSalon orgId={orgId} />
      <div className="storefront__list" aria-busy="true" aria-label="Загружаем">
        <Skeleton height={36} width="40%" />
        <Skeleton height={88} />
      </div>
    </StorefrontFrame>
  )
}

function MasterFallback({ orgId, salon, personnel }: FallbackProps) {
  if (personnel.isLoading) return <MasterLoading orgId={orgId} />
  const failed = personnel.isError && !isMissing(personnel.error)
  return (
    <StorefrontFrame title={salon}>
      <BackToSalon orgId={orgId} />
      {failed ? (
        <QueryAlert error={personnel.error} onRetry={() => void personnel.refetch()} />
      ) : (
        <EmptyState title="Мастер не найден" text="Этого мастера нет в организации." />
      )}
    </StorefrontFrame>
  )
}

function sortedWorks(items: PortfolioItem[] | undefined): PortfolioItem[] {
  return [...(items ?? [])].sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))
}

function ReviewsSection({ reviews }: { reviews: Data['reviews'] }) {
  return (
    <section className="storefront__section" aria-label="Отзывы">
      <h2>Отзывы</h2>
      <CursorList
        query={reviews}
        emptyTitle="Пока нет отзывов"
        renderItem={(review) => (
          <ListCard key={review.id} title={review.author?.trim() || 'Клиент'} meta={formatScore(review.rating)}>
            {review.comment?.trim() ? <p className="storefront__bio">{review.comment}</p> : null}
          </ListCard>
        )}
      />
    </section>
  )
}

function MasterProfile({ orgId, master, data }: { orgId: string; master: Personnel; data: Data }) {
  const bio = master.bio.trim()
  return (
    <StorefrontFrame title={master.name}>
      <div className="storefront__back">
        <BackToSalon orgId={orgId} />
        <p className="storefront__note">{formatRating(master.rating_avg, master.rating_count)}</p>
      </div>
      {bio ? <p className="storefront__bio">{bio}</p> : null}
      <Link className="button button--primary" to={personnelBookingPath(orgId, master.id)}>
        Записаться к этому мастеру
      </Link>
      <section className="storefront__section" aria-label="Портфолио">
        <h2>Портфолио</h2>
        <PortfolioList query={data.portfolio} works={sortedWorks(data.portfolio.data)} />
      </section>
      <ReviewsSection reviews={data.reviews} />
    </StorefrontFrame>
  )
}

export function MasterPage() {
  const { orgId = '', id = '' } = useParams()
  const data = useMasterData(orgId, id)
  if (orgId === '') return <SalonMissing />
  const fallback = organizationFallback(data.organization)
  if (fallback) return fallback
  const { personnel } = data
  if (!personnel.isSuccess || !data.belongsHere) {
    return <MasterFallback orgId={orgId} salon={data.organization.data?.name} personnel={personnel} />
  }
  return <MasterProfile orgId={orgId} master={personnel.data} data={data} />
}

function BackToSalon({ orgId }: { orgId: string }) {
  return (
    <Link className="text-link" to={`/b/${orgId}`}>
      К организации
    </Link>
  )
}

type PortfolioQuery = { isLoading: boolean; isError: boolean; error: unknown; refetch: () => unknown }

function PortfolioList({ query, works }: { query: PortfolioQuery; works: PortfolioItem[] }) {
  if (query.isLoading) return <PortfolioSkeleton />
  if (query.isError) return <QueryAlert error={query.error} onRetry={() => void query.refetch()} />
  if (works.length === 0) return <EmptyState title="Пока нет работ" />
  return (
    <div className="portfolio">
      {works.map((item) => (
        <PortfolioPhoto key={item.id} item={item} />
      ))}
    </div>
  )
}

function PortfolioSkeleton() {
  return (
    <div className="portfolio" aria-busy="true" aria-label="Загружаем">
      <Skeleton height={160} />
      <Skeleton height={160} />
    </div>
  )
}

function PortfolioPhoto({ item }: { item: PortfolioItem }) {
  const [failed, setFailed] = useState(false)
  const caption = item.description.trim()

  return (
    <figure className="portfolio__item">
      <div className="portfolio__frame">
        {failed ? (
          <span className="portfolio__fallback">Фото недоступно</span>
        ) : (
          <img src={item.url} alt={caption || 'Работа мастера'} onError={() => setFailed(true)} />
        )}
      </div>
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  )
}
