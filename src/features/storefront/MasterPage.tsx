import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { getOrganization } from '@/api/organizations.ts'
import { getPersonnel, listPersonnelReviews, listPortfolio } from '@/api/personnel.ts'
import type { PortfolioItem, PublicReview } from '@/api/types.ts'
import { formatRating, formatScore, personnelBookingPath } from '@/features/storefront/format.ts'
import {
  CursorList,
  QueryAlert,
  SalonMissing,
  StorefrontFrame,
  isMissing,
  useCursorQuery,
} from '@/features/storefront/parts.tsx'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { ListCard } from '@/ui/ListCard.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'

export function MasterPage() {
  const { orgId = '', id = '' } = useParams()

  const organization = useQuery({
    queryKey: ['storefront', 'organization', orgId],
    enabled: orgId !== '',
    retry: false,
    queryFn: ({ signal }) => getOrganization(orgId, { signal }),
  })

  const personnel = useQuery({
    queryKey: ['storefront', 'master', id],
    enabled: id !== '',
    retry: false,
    queryFn: ({ signal }) => getPersonnel(id, { signal }),
  })

  const belongsHere = personnel.isSuccess && personnel.data.organization_id === organization.data?.id

  const portfolio = useQuery({
    queryKey: ['storefront', 'portfolio', id],
    enabled: belongsHere,
    retry: false,
    queryFn: ({ signal }) => listPortfolio(id, { signal }),
  })

  const reviews = useCursorQuery<PublicReview>(
    ['storefront', 'reviews', id],
    (cursor, signal) => listPersonnelReviews(id, { cursor, limit: 50 }, { signal }),
    belongsHere,
  )

  if (orgId === '') return <SalonMissing />

  if (!organization.isSuccess) {
    if (organization.isError && !isMissing(organization.error)) {
      return (
        <StorefrontFrame title="Организация">
          <QueryAlert error={organization.error} onRetry={() => void organization.refetch()} />
        </StorefrontFrame>
      )
    }
    if (organization.isError) return <SalonMissing />
    return <StorefrontFrame />
  }

  const salon = organization.data

  if (!personnel.isSuccess || !belongsHere) {
    if (personnel.isLoading) {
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
    if (personnel.isError && !isMissing(personnel.error)) {
      return (
        <StorefrontFrame title={salon.name}>
          <BackToSalon orgId={orgId} />
          <QueryAlert error={personnel.error} onRetry={() => void personnel.refetch()} />
        </StorefrontFrame>
      )
    }
    return (
      <StorefrontFrame title={salon.name}>
        <BackToSalon orgId={orgId} />
        <EmptyState title="Мастер не найден" text="Этого мастера нет в организации." />
      </StorefrontFrame>
    )
  }

  const master = personnel.data
  const bio = master.bio.trim()
  const works = [...(portfolio.data ?? [])].sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))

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
        <PortfolioList query={portfolio} works={works} />
      </section>
      <section className="storefront__section" aria-label="Отзывы">
        <h2>Отзывы</h2>
        {belongsHere ? (
          <CursorList
            query={reviews}
            emptyTitle="Пока нет отзывов"
            renderItem={(review) => (
              <ListCard key={review.id} title={review.author?.trim() || 'Клиент'} meta={formatScore(review.rating)}>
                {review.comment?.trim() ? <p className="storefront__bio">{review.comment}</p> : null}
              </ListCard>
            )}
          />
        ) : null}
      </section>
    </StorefrontFrame>
  )
}

function BackToSalon({ orgId }: { orgId: string }) {
  return (
    <Link className="text-link" to={`/b/${orgId}`}>
      К организации
    </Link>
  )
}

function PortfolioList({
  query,
  works,
}: {
  query: { isLoading: boolean; isError: boolean; error: unknown; refetch: () => unknown }
  works: PortfolioItem[]
}) {
  if (query.isLoading) {
    return (
      <div className="portfolio" aria-busy="true" aria-label="Загружаем">
        <Skeleton height={160} />
        <Skeleton height={160} />
      </div>
    )
  }

  if (query.isError) {
    return <QueryAlert error={query.error} onRetry={() => void query.refetch()} />
  }

  if (works.length === 0) {
    return <EmptyState title="Пока нет работ" />
  }

  return (
    <div className="portfolio">
      {works.map((item) => (
        <PortfolioPhoto key={item.id} item={item} />
      ))}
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
