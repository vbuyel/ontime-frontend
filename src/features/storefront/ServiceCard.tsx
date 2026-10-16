import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { formatDuration, formatPrice } from '@/features/storefront/format.ts'
import '@/features/storefront/storefront.css'

type ServiceCardProps = {
  name: string
  durationMinutes: number
  cost: number
  currency: string
  salon?: ReactNode
  /** Map sits on the right on wide screens. */
  map?: ReactNode
  action: ReactNode
}

type FactsProps = Pick<ServiceCardProps, 'durationMinutes' | 'cost' | 'currency'>

function ServiceFacts({ durationMinutes, cost, currency }: FactsProps) {
  return (
    <dl className="service-card__facts">
      <div>
        <dt>Длительность</dt>
        <dd>{formatDuration(durationMinutes)}</dd>
      </div>
      <div>
        <dt>Цена</dt>
        <dd>{formatPrice(cost, currency)}</dd>
      </div>
    </dl>
  )
}

export function ServiceCard({ name, durationMinutes, cost, currency, salon, map, action }: ServiceCardProps) {
  return (
    <article className="service-card">
      <div className="service-card__body">
        <div className="service-card__main">
          <h3 className="service-card__title">{name}</h3>
          {salon ? <div className="service-card__salon">{salon}</div> : null}
          <ServiceFacts durationMinutes={durationMinutes} cost={cost} currency={currency} />
        </div>
        {map ? <div className="service-card__map-side">{map}</div> : null}
      </div>
      <div className="service-card__action">{action}</div>
    </article>
  )
}

export function ServiceCardLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link className="button button--primary" to={to}>
      {children}
    </Link>
  )
}
