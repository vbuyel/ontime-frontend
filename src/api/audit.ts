import { ApiResource } from '@/api/base/ApiResource.ts'
import type { Page, PageQuery, RequestOptions } from '@/api/http.ts'
import type { AuditEntry } from '@/api/types.ts'

export class AuditApi extends ApiResource {
  protected readonly basePath = '/audit'

  list(query: PageQuery = {}, options?: RequestOptions): Promise<Page<AuditEntry>> {
    return this.get<Page<AuditEntry>>(this.path(), options, { cursor: query.cursor, limit: query.limit })
  }
}

export const auditApi = new AuditApi()
