import { Button } from '@/ui/Button.tsx'

type MorePages = {
  hasNextPage: boolean
  isFetchingNextPage: boolean
  fetchNextPage: () => Promise<unknown>
}

/** "Show more" for an infinite query; hidden when there is no next page. */
export function LoadMoreButton({ query, label = 'Показать ещё' }: { query: MorePages; label?: string }) {
  if (!query.hasNextPage) return null
  return (
    <Button variant="normal" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
      {query.isFetchingNextPage ? 'Загружаем…' : label}
    </Button>
  )
}
