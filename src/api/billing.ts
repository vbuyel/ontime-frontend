import { request } from '@/api/http.ts'
import type { RequestOptions } from '@/api/http.ts'
import type { ConnectStatus, Invoice, PricingManifest, Subscription, UrlResponse } from '@/api/types.ts'

export function getSubscription(options?: RequestOptions): Promise<Subscription> {
  return request<Subscription>('GET', '/billing/subscription', options)
}

export function listInvoices(options?: RequestOptions): Promise<Invoice[]> {
  return request<Invoice[]>('GET', '/billing/invoices', options)
}

export function payInvoice(id: string, options?: RequestOptions): Promise<Invoice> {
  return request<Invoice>('POST', `/billing/invoices/${encodeURIComponent(id)}/pay`, options)
}

export function createPaymentMethodSession(options?: RequestOptions): Promise<UrlResponse> {
  return request<UrlResponse>('POST', '/billing/payment-method', options)
}

export function createConnectOnboardingLink(options?: RequestOptions): Promise<UrlResponse> {
  return request<UrlResponse>('POST', '/billing/connect/onboarding-link', options)
}

export function getConnectStatus(options?: RequestOptions): Promise<ConnectStatus> {
  return request<ConnectStatus>('GET', '/billing/connect/status', options)
}

export function getPricingRules(options?: RequestOptions): Promise<PricingManifest> {
  return request<PricingManifest>('GET', '/billing/pricing-rules', options)
}

