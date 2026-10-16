import { ApiResource } from '@/api/base/ApiResource.ts'
import type { RequestOptions } from '@/api/http.ts'
import type { ConnectStatus, Invoice, PlanRequest, PricingManifest, Subscription, UrlResponse } from '@/api/types.ts'

export class BillingApi extends ApiResource {
  protected readonly basePath = '/billing'

  getSubscription(options?: RequestOptions): Promise<Subscription> {
    return this.get<Subscription>(this.path('subscription'), options)
  }

  changePlan(plan: PlanRequest, options?: RequestOptions): Promise<Subscription> {
    return this.put<Subscription>(this.path('plan'), plan, options)
  }

  listInvoices(options?: RequestOptions): Promise<Invoice[]> {
    return this.get<Invoice[]>(this.path('invoices'), options)
  }

  payInvoice(id: string, options?: RequestOptions): Promise<Invoice> {
    return this.post<Invoice>(this.path('invoices', id, 'pay'), undefined, options)
  }

  createPaymentMethodSession(options?: RequestOptions): Promise<UrlResponse> {
    return this.post<UrlResponse>(this.path('payment-method'), undefined, options)
  }

  createConnectOnboardingLink(options?: RequestOptions): Promise<UrlResponse> {
    return this.post<UrlResponse>(this.path('connect', 'onboarding-link'), undefined, options)
  }

  getConnectStatus(options?: RequestOptions): Promise<ConnectStatus> {
    return this.get<ConnectStatus>(this.path('connect', 'status'), options)
  }

  getPricingRules(options?: RequestOptions): Promise<PricingManifest> {
    return this.get<PricingManifest>(this.path('pricing-rules'), options)
  }
}

export const billingApi = new BillingApi()
