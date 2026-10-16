import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { aiApi } from '@/api/ai.ts'
import type { AiSubscription } from '@/api/types.ts'

function wantsOpenStudio(params: URLSearchParams): boolean {
  return params.get('open') === '1' || params.get('try') === '1'
}

function without(params: URLSearchParams, ...keys: string[]): URLSearchParams {
  const next = new URLSearchParams(params)
  for (const key of keys) next.delete(key)
  return next
}

export function moneyText(amount: AiSubscription['price_amount'] | number): string | null {
  if (typeof amount === 'number' && Number.isFinite(amount)) return String(amount)
  if (typeof amount === 'string' && amount.trim() !== '') return amount.trim()
  return null
}

export function quotaLeft(used: number, quota: number): number {
  if (!Number.isFinite(used) || !Number.isFinite(quota)) return 0
  return Math.max(0, quota - used)
}

/** Back from checkout (`subscribed=1`): reload the subscription and drop the flag from the address. */
function useCheckoutReturn() {
  const queryClient = useQueryClient()
  const [params, setParams] = useSearchParams()
  const [awaitingPayment] = useState(() => params.get('subscribed') === '1')
  useEffect(() => {
    if (params.get('subscribed') !== '1') return
    void queryClient.invalidateQueries({ queryKey: ['ai', 'subscription'] })
    setParams(without(params, 'subscribed'), { replace: true })
  }, [params, queryClient, setParams])
  return awaitingPayment
}

/** The studio opens from `open=1` / `try=1` or the button, and scrolls into view. */
function useStudioOpen() {
  const [params, setParams] = useSearchParams()
  const [studioOpen, setStudioOpen] = useState(() => wantsOpenStudio(params))
  const studioRef = useRef<HTMLElement | null>(null)
  useEffect(() => {
    if (!wantsOpenStudio(params)) return
    setStudioOpen(true)
    setParams(without(params, 'open', 'try'), { replace: true })
  }, [params, setParams])
  useEffect(() => {
    if (!studioOpen || !studioRef.current) return
    studioRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [studioOpen])
  return { studioOpen, openStudio: () => setStudioOpen(true), studioRef }
}

export function useAiPage() {
  const awaitingPayment = useCheckoutReturn()
  const studio = useStudioOpen()
  const subscription = useQuery({
    queryKey: ['ai', 'subscription'],
    retry: false,
    queryFn: ({ signal }) => aiApi.getSubscription({ auth: true, signal }),
  })
  const active = subscription.data?.active === true
  const price = subscription.data ? moneyText(subscription.data.price_amount) : null
  return { ...studio, awaitingPayment, subscription, active, price }
}

export type AiPageState = ReturnType<typeof useAiPage>
