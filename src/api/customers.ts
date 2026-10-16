import { CrudResource } from '@/api/base/CrudResource.ts'
import type { PageQuery, Query, RequestOptions } from '@/api/http.ts'
import type { Customer, CustomerCreateRequest, CustomerPatch } from '@/api/types.ts'

export type CustomerListQuery = PageQuery & {
  phone?: string
  q?: string
}

export class CustomersApi extends CrudResource<Customer, CustomerCreateRequest, CustomerPatch, CustomerListQuery> {
  protected readonly basePath = '/customers'

  protected listQuery(query: CustomerListQuery): Query {
    return { phone: query.phone, q: query.q, cursor: query.cursor, limit: query.limit }
  }

  /** The signed-in customer's own profile. */
  getMyProfile(options?: RequestOptions): Promise<Customer> {
    return this.get<Customer>(this.path('me'), { auth: true, ...options })
  }

  /** A customer changes their own first / last name. */
  updateMyProfile(
    changes: Pick<CustomerPatch, 'first_name' | 'last_name'>,
    options?: RequestOptions,
  ): Promise<Customer | undefined> {
    return this.patch<Customer>(this.path('me'), changes, { auth: true, ...options })
  }
}

export const customersApi = new CustomersApi()
