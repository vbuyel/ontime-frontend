import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import { isApiError } from '@/api/http.ts'
import { getCustomer } from '@/api/customers.ts'
import { getOrganization } from '@/api/organizations.ts'
import { getPersonnel } from '@/api/personnel.ts'
import { getService } from '@/api/services.ts'
import type { Booking, Customer, Organization, Personnel, Service } from '@/api/types.ts'

const catalogStaleTime = 60_000

export type VisitFacts = {
  organization: UseQueryResult<Organization>
  service: UseQueryResult<Service>
  personnel: UseQueryResult<Personnel>
  customer: UseQueryResult<Customer>
}

export function useVisitFacts(booking: Booking, client: boolean): VisitFacts {
  const organization = useQuery({
    queryKey: ['organization', booking.organization_id],
    staleTime: catalogStaleTime,
    retry: false,
    queryFn: ({ signal }) => getOrganization(booking.organization_id, { signal }),
  })

  const service = useQuery({
    queryKey: ['service', booking.service_id],
    staleTime: catalogStaleTime,
    retry: false,
    queryFn: ({ signal }) => getService(booking.service_id, { signal }),
  })

  const personnel = useQuery({
    queryKey: ['personnel', booking.personnel_id],
    staleTime: catalogStaleTime,
    retry: false,
    queryFn: ({ signal }) => getPersonnel(booking.personnel_id, { signal }),
  })

  const customer = useQuery({
    queryKey: ['customer', booking.customer_id],
    enabled: client,
    staleTime: catalogStaleTime,
    retry: false,
    queryFn: ({ signal }) => getCustomer(booking.customer_id, { auth: true, signal }),
  })

  return { organization, service, personnel, customer }
}

export function errorText(error: unknown): string {
  if (isApiError(error)) return error.detail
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
