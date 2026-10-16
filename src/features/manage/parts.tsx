import type { UseQueryResult } from '@tanstack/react-query'
import { errorText } from '@/features/visits/useVisitFacts.ts'
import { RetryBlock } from '@/ui/RetryBlock.tsx'

export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <article className="manage__stat">
      <span className="manage__stat-value">{value}</span>
      <span className="manage__stat-label">{label}</span>
    </article>
  )
}

/** A failed query's error with "try again"; nothing while it has not failed. */
export function QueryRetry({ query }: { query: UseQueryResult<unknown> }) {
  if (!query.isError) return null
  return <RetryBlock className="manage__list" message={errorText(query.error)} onRetry={() => void query.refetch()} />
}
