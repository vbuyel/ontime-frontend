import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router'
import { billingApi } from '@/api/billing.ts'
import { useOwnOrganization } from '@/features/common/useOrganization.ts'

export type ReturnKind = 'card' | 'connect' | 'refresh'

function readReturnKind(params: URLSearchParams): ReturnKind | null {
  if (params.get('payment_method') === 'saved') return 'card'
  if (params.get('done') === '1') return 'connect'
  if (params.get('refresh') === '1') return 'refresh'
  return null
}

function withoutReturnParams(current: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(current)
  next.delete('payment_method')
  next.delete('done')
  next.delete('refresh')
  return next
}

/** Back from Stripe (card, payouts): reload billing once and clean the address. */
function useStripeReturn(): ReturnKind | null {
  const queryClient = useQueryClient()
  const [params, setParams] = useSearchParams()
  const [returnKind] = useState(() => readReturnKind(params))
  const clearedReturn = useRef(false)
  useEffect(() => {
    if (!returnKind || clearedReturn.current) return
    clearedReturn.current = true
    void queryClient.invalidateQueries({ queryKey: ['billing'] })
    setParams(withoutReturnParams, { replace: true })
  }, [queryClient, returnKind, setParams])
  return returnKind
}

/** `#invoices`, `#connect` or `/billing/connect` scroll to their section once everything loaded. */
function useAnchorScroll(ready: boolean) {
  const location = useLocation()
  const fromPath = location.pathname === '/billing/connect' ? 'connect' : ''
  const anchor = location.hash.startsWith('#') ? location.hash.slice(1) : fromPath
  useEffect(() => {
    if (!anchor || !ready) return
    document.getElementById(anchor)?.scrollIntoView({ block: 'start' })
  }, [anchor, ready])
}

function useBillingQueries() {
  const subscription = useQuery({
    queryKey: ['billing', 'subscription'],
    retry: false,
    queryFn: ({ signal }) => billingApi.getSubscription({ auth: true, signal }),
  })
  const invoices = useQuery({
    queryKey: ['billing', 'invoices'],
    retry: false,
    queryFn: ({ signal }) => billingApi.listInvoices({ auth: true, signal }),
  })
  const connect = useQuery({
    queryKey: ['billing', 'connect'],
    retry: false,
    queryFn: ({ signal }) => billingApi.getConnectStatus({ auth: true, signal }),
  })
  return { subscription, invoices, connect }
}

/** Dates are shown in the organization's zone. */
function useZone() {
  const { organizationId, organization } = useOwnOrganization()
  const zonePending = organizationId !== '' && organization.isPending
  return { timeZone: organization.data?.timezone ?? null, zonePending }
}

export type Zone = ReturnType<typeof useZone>

export function useBillingPage() {
  const zone = useZone()
  const returnKind = useStripeReturn()
  const queries = useBillingQueries()
  const { subscription, invoices, connect } = queries
  useAnchorScroll(!subscription.isPending && !invoices.isPending && !connect.isPending)
  return { ...queries, zone, returnKind }
}

export type BillingPageState = ReturnType<typeof useBillingPage>
