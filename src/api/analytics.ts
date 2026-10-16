import { ApiResource } from '@/api/base/ApiResource.ts'
import type { RequestOptions } from '@/api/http.ts'
import type { BookingsReport, DashboardStats, RevenueReport } from '@/api/types.ts'

export class AnalyticsApi extends ApiResource {
  protected readonly basePath = '/analytics'

  getDashboard(options?: RequestOptions): Promise<DashboardStats> {
    return this.get<DashboardStats>(this.path('dashboard'), options)
  }

  getRevenue(query: { month?: string } = {}, options?: RequestOptions): Promise<RevenueReport> {
    return this.get<RevenueReport>(this.path('revenue'), options, { month: query.month })
  }

  getBookingsReport(
    query: { from_date?: string; to_date?: string } = {},
    options?: RequestOptions,
  ): Promise<BookingsReport> {
    return this.get<BookingsReport>(this.path('bookings'), options, query)
  }
}

export const analyticsApi = new AnalyticsApi()
