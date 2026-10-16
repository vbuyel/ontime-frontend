import { Link } from 'react-router'
import type { Service } from '@/api/types.ts'
import type { SalonLabel } from '@/features/catalog/useCatalog.ts'
import { serviceBookingPath } from '@/features/storefront/format.ts'
import { OrgAddressMap, OrgAddressText, useOrgGeoPoint } from '@/features/storefront/OrgAddressMap.tsx'
import { ServiceCard, ServiceCardLink } from '@/features/storefront/ServiceCard.tsx'
import { formatDistance } from '@/features/storefront/serviceFind.ts'
import { Skeleton } from '@/ui/Skeleton.tsx'

type CatalogServiceCardProps = {
  service: Service
  salon: SalonLabel | undefined
  /** Km from the user; shown only when sorting by distance. */
  distance?: number | null
}

export function CatalogServiceCard({ service, salon, distance }: CatalogServiceCardProps) {
  const point = useOrgGeoPoint(salon?.address ?? null, salon?.country)
  const salonBlock = salon ? (
    <SalonBlock service={service} salon={salon} point={point} distance={distance} />
  ) : (
    <Skeleton width={160} height={20} />
  )
  const map = salon?.address ? <SalonMap salon={salon} address={salon.address} point={point} /> : undefined
  return (
    <ServiceCard
      name={service.name}
      durationMinutes={service.duration_minutes}
      cost={service.cost}
      currency={service.currency}
      salon={salonBlock}
      map={map}
      action={<BookLink service={service} />}
    />
  )
}

type SalonMapProps = { salon: SalonLabel; address: string; point: ReturnType<typeof useOrgGeoPoint> }

function SalonMap({ salon, address, point }: SalonMapProps) {
  return <OrgAddressMap addressLine={address} organizationName={salon.name} point={point} />
}

function BookLink({ service }: { service: Service }) {
  return <ServiceCardLink to={serviceBookingPath(service.organization_id, service.id)}>Записаться</ServiceCardLink>
}

type SalonBlockProps = {
  service: Service
  salon: SalonLabel
  point: ReturnType<typeof useOrgGeoPoint>
  distance?: number | null
}

function SalonBlock({ service, salon, point, distance }: SalonBlockProps) {
  return (
    <div className="service-card__salon-block">
      <Link className="text-link" to={`/b/${service.organization_id}`}>
        {salon.name}
      </Link>
      {salon.address ? <OrgAddressText addressLine={salon.address} point={point} /> : null}
      {distance != null ? <span className="service-card__distance">{formatDistance(distance)} от вас</span> : null}
    </div>
  )
}
