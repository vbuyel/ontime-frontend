import { request } from '@/api/http.ts'
import type { Page, PageQuery, RequestOptions } from '@/api/http.ts'
import type { AuditEntry, BookingsReport, DashboardStats, RevenueReport } from '@/api/types.ts'

export function getDashboard(options?: RequestOptions): Promise<DashboardStats> {
  return request<DashboardStats>('GET', '/analytics/dashboard', options)
}

export function getRevenue(
  query: { month?: string } = {},
  options?: RequestOptions,
): Promise<RevenueReport> {
  return request<RevenueReport>('GET', '/analytics/revenue', {
    ...options,
    query: { month: query.month },
  })
}

export function getBookingsReport(
  query: { from_date?: string; to_date?: string } = {},
  options?: RequestOptions,
): Promise<BookingsReport> {
  return request<BookingsReport>('GET', '/analytics/bookings', { ...options, query })
}

export function listAudit(query: PageQuery = {}, options?: RequestOptions): Promise<Page<AuditEntry>> {
  return request<Page<AuditEntry>>('GET', '/audit', {
    ...options,
    query: { cursor: query.cursor, limit: query.limit },
  })
}
