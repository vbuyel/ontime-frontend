import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { getOrganization } from '@/api/organizations.ts'
import { listPersonnel } from '@/api/personnel.ts'
import { listServices } from '@/api/services.ts'
import type { Personnel, Service } from '@/api/types.ts'
import { formatDuration, formatPrice, formatRating, serviceBookingPath } from '@/features/storefront/format.ts'
import { CursorList, QueryAlert, SalonMissing, StorefrontFrame, isMissing, useCursorQuery } from '@/features/storefront/parts.tsx'
import { ListCard } from '@/ui/ListCard.tsx'
import { TextField } from '@/ui/TextField.tsx'

export function StorefrontPage() {
  const { orgId = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const q = params.get('q')?.trim() ?? ''
  const [draft, setDraft] = useState(q)

  useEffect(() => {
    setDraft(q)
  }, [q])

  useEffect(() => {
    const next = draft.trim()
    if (next === q) return
    const timer = window.setTimeout(() => {
      setParams(
        (current) => {
          const updated = new URLSearchParams(current)
          if (next) updated.set('q', next)
          else updated.delete('q')
          return updated
        },
        { replace: true },
      )
    }, 300)
    return () => window.clearTimeout(timer)
  }, [draft, q, setParams])

  const organization = useQuery({
    queryKey: ['storefront', 'organization', orgId],
    enabled: orgId !== '',
    retry: false,
    queryFn: ({ signal }) => getOrganization(orgId, { signal }),
  })

  const catalogReady = orgId !== ''

  const services = useCursorQuery<Service>(
    ['storefront', 'services', orgId, q],
    (cursor, signal) => listServices({ organization_id: orgId, active: true, q, cursor, limit: 50 }, { signal }),
    catalogReady,
  )

  const personnel = useCursorQuery<Personnel>(
    ['storefront', 'personnel', orgId],
    (cursor, signal) => listPersonnel({ organization_id: orgId, cursor, limit: 50 }, { signal }),
    catalogReady,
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

  return (
    <StorefrontFrame title={salon.name}>
      <form className="storefront__section" role="search" onSubmit={(event) => event.preventDefault()}>
        <TextField
          label="Поиск услуги"
          type="search"
          value={draft}
          autoComplete="off"
          onChange={(event) => setDraft(event.target.value)}
        />
      </form>
      <section className="storefront__section" aria-label="Услуги">
        <h2>Услуги</h2>
        <CursorList
          query={services}
          emptyTitle={q ? 'Ничего не найдено' : 'Пока нет услуг'}
          emptyText={q ? 'Нет услуг с таким названием.' : 'Организация ещё не добавила услуги.'}
          renderItem={(service) => (
            <ListCard
              key={service.id}
              title={service.name}
              meta={`${formatDuration(service.duration_minutes)} · ${formatPrice(service.cost, service.currency)}`}
            >
              <div className="storefront-card__action">
                <Link className="button button--primary" to={serviceBookingPath(orgId, service.id)}>
                  Записаться
                </Link>
              </div>
            </ListCard>
          )}
        />
      </section>
      <section className="storefront__section" aria-label="Мастера">
        <h2>Мастера</h2>
        <CursorList
          query={personnel}
          emptyTitle="Пока нет мастеров"
          renderItem={(person) => (
            <ListCard key={person.id} title={person.name} meta={formatRating(person.rating_avg, person.rating_count)}>
              <div className="storefront-card__action">
                <Link className="button button--normal" to={`/b/${orgId}/masters/${person.id}`}>
                  Открыть мастера
                </Link>
              </div>
            </ListCard>
          )}
        />
      </section>
    </StorefrontFrame>
  )
}
