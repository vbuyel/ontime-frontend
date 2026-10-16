import { useQuery } from '@tanstack/react-query'
import { analyticsApi } from '@/api/analytics.ts'
import { billingApi } from '@/api/billing.ts'
import { personnelApi } from '@/api/personnel.ts'
import { servicesApi } from '@/api/services.ts'
import { useOwnOrganization } from '@/features/common/useOrganization.ts'

function useBillingState() {
  const subscription = useQuery({
    queryKey: ['billing', 'subscription'],
    retry: false,
    queryFn: ({ signal }) => billingApi.getSubscription({ auth: true, signal }),
  })
  const connect = useQuery({
    queryKey: ['billing', 'connect'],
    retry: false,
    queryFn: ({ signal }) => billingApi.getConnectStatus({ auth: true, signal }),
  })
  return { subscription, connect }
}

/** Whether the salon has any service and any master yet (one row of each is enough). */
function useCatalogState() {
  const services = useQuery({
    queryKey: ['services', 'exists'],
    retry: false,
    queryFn: ({ signal }) => servicesApi.list({ limit: 1 }, { auth: true, signal }),
  })
  const personnel = useQuery({
    queryKey: ['personnel', 'exists'],
    retry: false,
    queryFn: ({ signal }) => personnelApi.list({ limit: 1 }, { auth: true, signal }),
  })
  return { services, personnel }
}

export function useOverview() {
  const dashboard = useQuery({
    queryKey: ['analytics', 'dashboard'],
    retry: false,
    queryFn: ({ signal }) => analyticsApi.getDashboard({ auth: true, signal }),
  })
  const { organization } = useOwnOrganization()
  return { dashboard, ...useBillingState(), ...useCatalogState(), timeZone: organization.data?.timezone }
}

export type Overview = ReturnType<typeof useOverview>
