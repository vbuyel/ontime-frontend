import type { ReactNode } from 'react'
import type { Personnel, Service } from '@/api/types.ts'
import { masterNames, serviceListError } from '@/features/manage/serviceForm.ts'
import type { ServicesPageState } from '@/features/manage/services/useServicesPage.ts'
import { formatDuration, formatPrice } from '@/features/storefront/format.ts'
import { Button } from '@/ui/Button.tsx'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { ListCard } from '@/ui/ListCard.tsx'
import { LoadingBlock } from '@/ui/LoadingBlock.tsx'
import { LoadMoreButton } from '@/ui/LoadMoreButton.tsx'
import { RetryBlock } from '@/ui/RetryBlock.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import { Status } from '@/ui/Status.tsx'

type PageProps = { page: ServicesPageState; newService: ReactNode }

function emptyCopy({ filtered, search }: ServicesPageState) {
  if (filtered) {
    const text = 'Нет услуг с таким названием, длительностью или ценой. Смените поиск или фильтр.'
    return { title: 'Ничего не найдено', text }
  }
  if (search.onlyActive) {
    return { title: 'Нет активных услуг', text: 'Снимите «Только активные», чтобы увидеть выключенные.' }
  }
  return { title: 'Пока нет услуг', text: 'Добавьте услугу в прайс.' }
}

export function ServiceResults({ page, newService }: PageProps) {
  const { services, waiting } = page.search
  if (waiting || services.isPending) return <LoadingBlock className="manage__list" bars={[96, 96]} />
  const retry = () => void services.refetch()
  if (services.isError && !services.data) {
    return <RetryBlock className="manage__list" message={serviceListError(services.error)} onRetry={retry} />
  }
  if (page.items === null) {
    return <RetryBlock className="manage__list" message="Сервер вернул непонятный ответ" onRetry={retry} />
  }
  if (page.items.length === 0) return <EmptyState {...emptyCopy(page)} action={newService} />
  return <ServiceList page={page} items={page.items} />
}

function ServiceList({ page, items }: { page: ServicesPageState; items: Service[] }) {
  const { services } = page.search
  const { personnel, people } = page.people
  return (
    <div className="manage__list" aria-busy={services.isFetching && !services.isFetchingNextPage ? true : undefined}>
      {items.map((service) => (
        <ServiceRow
          key={service.id}
          service={service}
          people={people}
          peoplePending={personnel.isPending}
          peopleFailed={personnel.isError}
          dialogs={page.dialogs}
        />
      ))}
      {services.isFetchNextPageError ? <ErrorMessage>{serviceListError(services.error)}</ErrorMessage> : null}
      <LoadMoreButton query={services} />
    </div>
  )
}

type ServiceRowProps = {
  service: Service
  people: Personnel[]
  peoplePending: boolean
  peopleFailed: boolean
  dialogs: ServicesPageState['dialogs']
}

function masterLine(service: Service, people: Personnel[], failed: boolean): string {
  if (failed) return 'Мастер не загрузился'
  const names = masterNames(service.id, people)
  return names.length > 0 ? names.join(', ') : 'Мастер не назначен'
}

function serviceMeta(service: Service): string {
  const cost = typeof service.cost === 'number' ? service.cost : Number(service.cost)
  const price = Number.isFinite(cost) ? formatPrice(cost, service.currency) : service.currency
  return `${formatDuration(service.duration_minutes)} · ${price}`
}

function ServiceRow({ service, people, peoplePending, peopleFailed, dialogs }: ServiceRowProps) {
  return (
    <ListCard title={service.name} meta={serviceMeta(service)}>
      {peoplePending ? (
        <Skeleton width="40%" height={20} />
      ) : (
        <span className="visit-row__line">{masterLine(service, people, peopleFailed)}</span>
      )}
      <Status tone={service.active ? 'success' : 'pending'}>{service.active ? 'Активна' : 'Выключена'}</Status>
      <div className="manage__row-actions">
        <Button variant="normal" onClick={() => dialogs.setEditing(service)}>
          Изменить
        </Button>
        <Button variant="danger" onClick={() => dialogs.setRemoving(service)}>
          Удалить
        </Button>
      </div>
    </ListCard>
  )
}
