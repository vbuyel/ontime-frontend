import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import { isApiError } from '@/api/http.ts'
import { customersApi } from '@/api/customers.ts'
import { personnelApi } from '@/api/personnel.ts'
import { servicesApi } from '@/api/services.ts'
import type { Booking, Customer, Organization, Personnel, Service } from '@/api/types.ts'
import { planErrorText } from '@/features/common/planErrors.ts'
import { useOrganization } from '@/features/common/useOrganization.ts'

const catalogStaleTime = 60_000

export type VisitFacts = {
  organization: UseQueryResult<Organization>
  service: UseQueryResult<Service>
  personnel: UseQueryResult<Personnel>
  customer: UseQueryResult<Customer>
}

/** The visit's service and master (public catalog rows, cached for a minute). */
function useCatalogRows(booking: Booking) {
  const service = useQuery({
    queryKey: ['service', booking.service_id],
    staleTime: catalogStaleTime,
    retry: false,
    queryFn: ({ signal }) => servicesApi.getById(booking.service_id, { signal }),
  })
  const personnel = useQuery({
    queryKey: ['personnel', booking.personnel_id],
    staleTime: catalogStaleTime,
    retry: false,
    queryFn: ({ signal }) => personnelApi.getById(booking.personnel_id, { signal }),
  })
  return { service, personnel }
}

/** Everything a visit row or card shows besides the booking itself; the client only when asked. */
export function useVisitFacts(booking: Booking, client: boolean): VisitFacts {
  const organization = useOrganization(booking.organization_id)
  const customer = useQuery({
    queryKey: ['customer', booking.customer_id],
    enabled: client,
    staleTime: catalogStaleTime,
    retry: false,
    queryFn: ({ signal }) => customersApi.getById(booking.customer_id, { auth: true, signal }),
  })
  return { organization, ...useCatalogRows(booking), customer }
}

export function errorText(error: unknown): string {
  if (isApiError(error)) return planErrorText(error.detail) ?? error.detail
  return 'Нет соединения с сервером'
}

/** Unknown id and a malformed id are both “not this booking”. */
export function isMissingBooking(error: unknown): boolean {
  return isApiError(error) && (error.status === 404 || error.status === 422)
}

/** A missing catalog row stays a quiet label. Other failures keep the API text. */
export function surfacedError(error: unknown): string | null {
  if (isApiError(error) && (error.status === 404 || error.status === 422)) return null
  return errorText(error)
}
