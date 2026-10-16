import type { UseQueryResult } from '@tanstack/react-query'
import { errorText } from '@/features/visits/useVisitFacts.ts'
import { LoadingBlock } from '@/ui/LoadingBlock.tsx'
import { RetryBlock } from '@/ui/RetryBlock.tsx'

/** Loading, or a failed (or unreadable, `readable` false) report with "try again". */
export function ReportState({ query, readable }: { query: UseQueryResult<unknown>; readable: boolean }) {
  if (query.isPending) return <LoadingBlock className="manage__list" bars={[88, 72]} />
  if (!query.isError && !(query.isSuccess && !readable)) return null
  const message = query.error ? errorText(query.error) : 'Сервер вернул непонятный ответ'
  return <RetryBlock className="manage__list" message={message} onRetry={() => void query.refetch()} />
}
