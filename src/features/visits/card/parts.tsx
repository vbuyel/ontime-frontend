import type { UseQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import type { Customer } from '@/api/types.ts'
import { customerName } from '@/features/visits/format.ts'
import { surfacedError } from '@/features/visits/useVisitFacts.ts'
import { Skeleton } from '@/ui/Skeleton.tsx'

export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </>
  )
}

/** A moment shown in the salon's zone: a placeholder while the zone loads, a note when it is unknown. */
export function ZoneValue({ pending, failed, text }: { pending: boolean; failed: boolean; text: string | null }) {
  if (pending) return <Skeleton width={180} height={20} />
  if (failed || !text) return <span>Время организации неизвестно</span>
  return text
}

type NamedValueProps<T> = { query: UseQueryResult<T>; value: string | undefined; missing: string }

export function NamedValue<T>({ query, value, missing }: NamedValueProps<T>) {
  if (query.isPending) return <Skeleton width={140} height={20} />
  if (query.isSuccess && value) return value
  if (query.isError && surfacedError(query.error)) return 'Не удалось загрузить'
  return missing
}

export function ClientFacts({ customer }: { customer: UseQueryResult<Customer> }) {
  if (customer.isPending) {
    return (
      <Fact label="Клиент">
        <Skeleton width={160} height={20} />
      </Fact>
    )
  }
  if (customer.isError && surfacedError(customer.error)) return <Fact label="Клиент">Не удалось загрузить клиента</Fact>
  if (!customer.data) return <Fact label="Клиент">Клиент недоступен</Fact>
  return (
    <>
      <Fact label="Клиент">{customerName(customer.data)}</Fact>
      <Fact label="Телефон">{customer.data.phone}</Fact>
    </>
  )
}
