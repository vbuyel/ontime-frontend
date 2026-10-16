import { useAuth } from '@/auth/AuthProvider.tsx'
import { can } from '@/auth/roles.ts'
import { CatalogServiceCard } from '@/features/catalog/CatalogServiceCard.tsx'
import { NearbyStatus } from '@/features/catalog/NearbyStatus.tsx'
import { useCatalog, type Catalog } from '@/features/catalog/useCatalog.ts'
import { AccountLink, CursorList } from '@/features/storefront/parts.tsx'
import { ServiceFindBar } from '@/features/storefront/ServiceFindBar.tsx'
import { findServices } from '@/features/storefront/serviceFind.ts'
import '@/features/storefront/storefront.css'

export function CatalogPage() {
  const inClientShell = can(useAuth().user?.role, 'shopAsClient')
  const catalog = useCatalog()
  const { position } = catalog
  return (
    <div className="storefront">
      <div className="storefront__top">
        <h1>Каталог услуг</h1>
        {inClientShell ? null : <AccountLink />}
      </div>
      <p className="storefront__note">Все активные услуги организаций. Выберите услугу, чтобы записаться.</p>
      <CatalogFindBar catalog={catalog} />
      {catalog.params.filters.sort === 'distance' ? <NearbyStatus {...position} /> : null}
      <section className="storefront__section" aria-label="Услуги">
        <CatalogResults catalog={catalog} />
      </section>
    </div>
  )
}

function CatalogResults({ catalog }: { catalog: Catalog }) {
  return (
    <CursorList
      query={catalog.services}
      emptyTitle={catalog.empty.title}
      emptyText={catalog.empty.text}
      transform={(items) => findServices(items, catalog.findOptions)}
      renderItem={(service) => (
        <CatalogServiceCard
          key={service.id}
          service={service}
          salon={catalog.labels.get(service.organization_id)}
          distance={catalog.distanceOf(service)}
        />
      )}
    />
  )
}

function CatalogFindBar({ catalog }: { catalog: Catalog }) {
  const { params } = catalog
  const { filters } = params
  return (
    <ServiceFindBar
      className="storefront__find"
      query={params.draft}
      onQuery={params.setDraft}
      durationMax={filters.durationMax}
      priceMax={filters.priceMax}
      sort={filters.sort}
      addressFilters
      nearbySort
      {...filters.address}
      onApply={params.applyFilters}
    />
  )
}
