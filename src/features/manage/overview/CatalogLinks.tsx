import { Link } from 'react-router'
import type { Page } from '@/api/http.ts'
import type { Overview } from '@/features/manage/overview/useOverview.ts'
import { QueryRetry } from '@/features/manage/parts.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'

function itemCount(page: Page<unknown> | undefined): number | null {
  if (!page || !Array.isArray(page.items)) return null
  return page.items.length
}

/** Links to add the first service or master while the salon has none. */
export function CatalogLinks({ overview }: { overview: Overview }) {
  const { services, personnel } = overview
  if (services.isPending || personnel.isPending) return <Skeleton height={24} width="180px" />
  const serviceCount = itemCount(services.data)
  const masterCount = itemCount(personnel.data)
  return (
    <>
      <QueryRetry query={services} />
      <QueryRetry query={personnel} />
      {!services.isError && serviceCount === null ? <ErrorMessage>Сервер вернул непонятный ответ</ErrorMessage> : null}
      {!personnel.isError && masterCount === null ? <ErrorMessage>Сервер вернул непонятный ответ</ErrorMessage> : null}
      {serviceCount === 0 || masterCount === 0 ? (
        <FirstSteps serviceCount={serviceCount} masterCount={masterCount} />
      ) : null}
    </>
  )
}

function FirstSteps({ serviceCount, masterCount }: { serviceCount: number | null; masterCount: number | null }) {
  return (
    <div className="manage__links">
      {serviceCount === 0 ? (
        <Link className="text-link" to="/manage/services">
          Добавить услугу
        </Link>
      ) : null}
      {masterCount === 0 ? (
        <Link className="text-link" to="/manage/team">
          Добавить мастера
        </Link>
      ) : null}
    </div>
  )
}
