import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import { customersApi } from '@/api/customers.ts'
import { organizationsApi } from '@/api/organizations.ts'
import { personnelApi } from '@/api/personnel.ts'
import { servicesApi } from '@/api/services.ts'
import type { Customer, Personnel, Service, User } from '@/api/types.ts'
import { can } from '@/auth/roles.ts'
import type { StartInput } from '@/features/booking/book/flow.ts'
import type { BookQuery } from '@/features/booking/query.ts'
import { salonDay } from '@/features/booking/time.ts'

/** A customer books in the salon from the address; staff and admins only in their own. */
export function bookOrganization(user: User | null, query: BookQuery) {
  const shopper = can(user?.role, 'shopAsClient')
  const orgId = shopper ? query.org : (user?.organization_id ?? '')
  const orgMismatch = !shopper && query.org !== '' && query.org !== orgId
  return { orgId, orgMismatch }
}

function useOrganization(orgId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['organization', orgId],
    enabled,
    retry: false,
    staleTime: 60_000,
    queryFn: ({ signal }) => organizationsApi.getById(orgId, { signal }),
  })
}

export type OrganizationQuery = ReturnType<typeof useOrganization>

function useServiceById(serviceId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['service', serviceId],
    enabled,
    retry: false,
    staleTime: 60_000,
    queryFn: ({ signal }) => servicesApi.getById(serviceId, { signal }),
  })
}

function usePersonById(personnelId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['personnel', personnelId],
    enabled,
    retry: false,
    staleTime: 60_000,
    queryFn: ({ signal }) => personnelApi.getById(personnelId, { signal }),
  })
}

function useCustomerById(customerId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['customer', customerId],
    enabled,
    retry: false,
    staleTime: 60_000,
    queryFn: ({ signal }) => customersApi.getById(customerId, { auth: true, signal }),
  })
}

/** Every master of the salon (at most 20 pages of 200). */
async function loadPersonnel(orgId: string, signal: AbortSignal): Promise<Personnel[]> {
  const items: Personnel[] = []
  let cursor: string | null = null
  let guard = 0
  do {
    const page = await personnelApi.list({ organization_id: orgId, cursor, limit: 200 }, { auth: true, signal })
    items.push(...page.items)
    cursor = page.next_cursor
    guard += 1
  } while (cursor && guard < 20)
  return items
}

function useSalonPeople(orgId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['personnel', 'salon', orgId],
    enabled,
    retry: false,
    staleTime: 60_000,
    queryFn: ({ signal }) => loadPersonnel(orgId, signal),
  })
}

export type PeopleQuery = ReturnType<typeof useSalonPeople>

/** Whether the query was needed at all and, if so, has answered either way. */
function settled(needed: boolean, query: UseQueryResult<unknown>): boolean {
  return !needed || query.isSuccess || query.isError
}

/** The service, master and client named in the address (a master always checks themself). */
function useRequested(user: User | null, query: BookQuery, orgReady: boolean) {
  const ownMaster = can(user?.role, 'actForOwnMasterOnly')
  const shopper = can(user?.role, 'shopAsClient')
  const personnelToCheck = ownMaster ? (user?.personnel_id ?? '') : query.personnel
  const mustCheckCustomer = !shopper && query.customer !== ''
  const service = useServiceById(query.service, query.service !== '' && orgReady)
  const personnelEnabled = personnelToCheck !== '' && orgReady && (ownMaster || query.personnel !== '')
  const personnel = usePersonById(personnelToCheck, personnelEnabled)
  const customer = useCustomerById(query.customer, mustCheckCustomer && orgReady)
  const mustCheckPersonnel = ownMaster ? personnelToCheck !== '' : query.personnel !== ''
  const isSettled = {
    service: settled(query.service !== '', service),
    personnel: settled(mustCheckPersonnel, personnel),
    customer: settled(mustCheckCustomer, customer),
  }
  return { service, personnel, customer, isSettled, mustCheckCustomer }
}

type Requested = ReturnType<typeof useRequested>

function validService(service: UseQueryResult<Service>, orgId: string): Service | null {
  if (!service.isSuccess || !service.data.active) return null
  return service.data.organization_id === orgId ? service.data : null
}

function validPerson(personnel: UseQueryResult<Personnel>, orgId: string): Personnel | null {
  if (!personnel.isSuccess) return null
  return personnel.data.organization_id === orgId ? personnel.data : null
}

function validCustomerId(user: User | null, customer: UseQueryResult<Customer>): string | null {
  if (can(user?.role, 'shopAsClient')) return user?.customer_id ?? null
  return customer.isSuccess ? customer.data.id : null
}

/** What the address asked for and the salon actually has. */
function checkedChoices(user: User | null, requested: Requested, orgId: string) {
  const service = validService(requested.service, orgId)
  const person = validPerson(requested.personnel, orgId)
  const ownMaster = can(user?.role, 'actForOwnMasterOnly')
  const staffPerson = ownMaster && person?.id === user?.personnel_id ? person : null
  return { service, person, staffPerson, customerId: validCustomerId(user, requested.customer) }
}

export type CheckedChoices = ReturnType<typeof checkedChoices>

/** Why parts of the address were dropped, as one sentence for the first step. */
function requestNotice(user: User | null, query: BookQuery, requested: Requested, choices: CheckedChoices) {
  const notes: string[] = []
  const { isSettled } = requested
  if (query.service !== '' && isSettled.service && !choices.service) notes.push('Эта услуга недоступна.')
  const checksMaster = query.personnel !== '' && !can(user?.role, 'actForOwnMasterOnly')
  if (checksMaster && isSettled.personnel && !choices.person) notes.push('Мастер не найден.')
  if (requested.mustCheckCustomer && isSettled.customer && !choices.customerId) notes.push('Клиент не найден.')
  return notes.length > 0 ? notes.join(' ') : null
}

/** The first wizard state built from the checked address. */
function startInput(user: User | null, choices: CheckedChoices, notice: string | null): StartInput {
  const ownMaster = can(user?.role, 'actForOwnMasterOnly')
  const shopper = can(user?.role, 'shopAsClient')
  return {
    customerId: shopper ? (user?.customer_id ?? null) : choices.customerId,
    serviceId: choices.service?.id ?? null,
    personnelId: ownMaster ? (choices.staffPerson?.id ?? null) : (choices.person?.id ?? null),
    notice,
  }
}

/** Everything the booking page loads before the wizard can start. */
export function useBookSources(user: User | null, query: BookQuery) {
  const { orgId, orgMismatch } = bookOrganization(user, query)
  const organization = useOrganization(orgId, orgId !== '' && !orgMismatch)
  const timeZone = organization.data?.timezone
  const today = timeZone ? salonDay(timeZone, new Date()) : null
  const requested = useRequested(user, query, organization.isSuccess)
  const people = useSalonPeople(orgId, organization.isSuccess)
  const choices = checkedChoices(user, requested, orgId)
  const { isSettled } = requested
  const catalogReady =
    organization.isSuccess && today !== null && isSettled.service && isSettled.personnel && isSettled.customer
  const notice = requestNotice(user, query, requested, choices)
  const start = (withNotice: boolean) => startInput(user, choices, withNotice ? notice : null)
  return { orgId, orgMismatch, organization, timeZone, today, requested, people, choices, catalogReady, notice, start }
}

export type BookSources = ReturnType<typeof useBookSources>
