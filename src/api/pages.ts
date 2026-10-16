import type { InfiniteData } from '@tanstack/react-query'
import type { Page } from '@/api/http.ts'

/** Items of every loaded page, skipping malformed pages and repeated ids. */
export function uniquePageItems<T extends { id: string }>(query: { data?: InfiniteData<Page<T>> }): T[] {
  const items = query.data?.pages.flatMap((page) => (Array.isArray(page.items) ? page.items : [])) ?? []
  const seen = new Set<string>()
  return items.filter((item) => {
    if (seen.has(item.id)) return false
    seen.add(item.id)
    return true
  })
}

/** Items of every loaded page without repeats or blank rows; null when any page is malformed. */
export function checkedPageItems<T extends { id: string }>(query: { data?: InfiniteData<Page<T>> }): T[] | null {
  const pages = query.data?.pages
  if (!pages) return []
  if (pages.some((page) => !page || !Array.isArray(page.items))) return null
  const seen = new Set<string>()
  return pages.flatMap((page) => page.items).filter((item) => {
    if (!item?.id || seen.has(item.id)) return false
    seen.add(item.id)
    return true
  })
}
