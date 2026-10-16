import type { Page, PageQuery, Query, RequestOptions } from '@/api/http.ts'
import { ApiResource } from '@/api/base/ApiResource.ts'

/**
 * A collection with the standard REST shape:
 * `POST /`, `GET /` (cursor pages), `GET /{id}`, `PATCH /{id}`, `DELETE /{id}`.
 *
 * Subclasses only say which query parameters the list accepts (`listQuery`).
 * Resources without this full shape (e.g. bookings: no PATCH) extend `ApiResource`
 * directly instead, so no client ever exposes an endpoint the API does not have.
 */
export abstract class CrudResource<
  TItem,
  TCreate,
  TPatch extends object,
  TListQuery extends PageQuery = PageQuery,
> extends ApiResource {
  /** Picks the query parameters this collection accepts. */
  protected abstract listQuery(query: TListQuery): Query

  create(body: TCreate, options?: RequestOptions): Promise<TItem> {
    return this.post<TItem>(this.path(), body, options)
  }

  list(query: TListQuery = {} as TListQuery, options?: RequestOptions): Promise<Page<TItem>> {
    return this.get<Page<TItem>>(this.path(), options, this.listQuery(query))
  }

  getById(id: string, options?: RequestOptions): Promise<TItem> {
    return this.get<TItem>(this.path(id), options)
  }

  update(id: string, changes: TPatch, options?: RequestOptions): Promise<TItem | undefined> {
    return this.patch<TItem>(this.path(id), changes, options)
  }

  remove(id: string, options?: RequestOptions): Promise<void> {
    return this.delete(this.path(id), options)
  }
}
