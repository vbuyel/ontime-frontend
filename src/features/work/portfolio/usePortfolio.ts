import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { personnelApi } from '@/api/personnel.ts'
import type { PortfolioItem } from '@/api/types.ts'
import { failureText, portfolioFailure } from '@/features/work/portfolioForm.ts'

export type RunLocked = (task: () => Promise<void>) => Promise<void>

/** One portfolio change at a time: `run` ignores a task while another is running. */
export function useTaskLock() {
  const lockRef = useRef(false)
  const [locked, setLocked] = useState(false)
  const run: RunLocked = async (task) => {
    if (lockRef.current) return
    lockRef.current = true
    setLocked(true)
    try {
      await task()
    } finally {
      lockRef.current = false
      setLocked(false)
    }
  }
  return { locked, run }
}

function ordered(items: PortfolioItem[]): PortfolioItem[] {
  return [...items].sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))
}

/** The master's works in display order; null when the answer is malformed or missing. */
export function usePortfolio(personnelId: string) {
  const portfolio = useQuery({
    queryKey: ['portfolio', personnelId],
    retry: false,
    queryFn: ({ signal }) => personnelApi.listPortfolio(personnelId, { auth: true, signal }),
  })
  const items = portfolio.isSuccess && Array.isArray(portfolio.data) ? ordered(portfolio.data) : null
  return { portfolio, items }
}

/** Reloads the portfolio here and on the storefront. */
export function useRefreshPortfolio(personnelId: string) {
  const queryClient = useQueryClient()
  return async () => {
    await queryClient.invalidateQueries({ queryKey: ['portfolio', personnelId] })
    await queryClient.invalidateQueries({ queryKey: ['storefront', 'portfolio', personnelId] })
  }
}

/** Moving a work to another position; a failure becomes `actionError`. */
export function useMoveWork(personnelId: string, run: RunLocked, refresh: () => Promise<void>) {
  const [actionError, setActionError] = useState<string | null>(null)
  async function move(item: PortfolioItem, position: number) {
    setActionError(null)
    await run(async () => {
      try {
        const saved = await personnelApi.updatePortfolioItem(personnelId, item.id, { position }, { auth: true })
        if (saved) await refresh()
      } catch (error) {
        setActionError(failureText(portfolioFailure(error)))
      }
    })
  }
  return { actionError, setActionError, move }
}
