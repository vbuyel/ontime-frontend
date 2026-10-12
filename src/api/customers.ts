import { patch, request } from '@/api/http.ts'
import type { Page, PageQuery, RequestOptions } from '@/api/http.ts'
import type { Customer, CustomerCreateRequest, CustomerPatch } from '@/api/types.ts'

export type CustomerListQuery = PageQuery & {
  phone?: string
  q?: string
}

export function createCustomer(body: CustomerCreateRequest, options?: RequestOptions): Promise<Customer> {
  return request<Customer>('POST', '/customers', { ...options, body })
}

export function listCustomers(
  query: CustomerListQuery = {},
  options?: RequestOptions,
): Promise<Page<Customer>> {
  return request<Page<Customer>>('GET', '/customers', {
    ...options,
    query: {
      phone: query.phone,
      q: query.q,
      cursor: query.cursor,
      limit: query.limit,
    },
  })
}

export function getCustomer(id: string, options?: RequestOptions): Promise<Customer> {
  return request<Customer>('GET', `/customers/${encodeURIComponent(id)}`, options)
}

export function updateCustomer(
  id: string,
  changes: CustomerPatch,
  options?: RequestOptions,
): Promise<Customer | undefined> {
  return patch<Customer>(`/customers/${encodeURIComponent(id)}`, changes, options)
}

/** The signed-in customer's own profile. */
export function getMyProfile(options?: RequestOptions): Promise<Customer> {
  return request<Customer>('GET', '/customers/me', { auth: true, ...options })
}

/** A customer changes their own first / last name. */
export function updateMyProfile(
  changes: Pick<CustomerPatch, 'first_name' | 'last_name'>,
  options?: RequestOptions,
): Promise<Customer | undefined> {
  return patch<Customer>('/customers/me', changes, { auth: true, ...options })
}

export function deleteCustomer(id: string, options?: RequestOptions): Promise<void> {
  return request<void>('DELETE', `/customers/${encodeURIComponent(id)}`, options)
}
