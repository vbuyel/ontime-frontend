import { ApiResource } from '@/api/base/ApiResource.ts'
import type { RequestOptions } from '@/api/http.ts'
import type {
  AiSubscription,
  Generation,
  GenerationRequest,
  ImageContentType,
  UploadTarget,
  UrlResponse,
} from '@/api/types.ts'

export class AiApi extends ApiResource {
  protected readonly basePath = '/ai'

  checkoutSubscription(options?: RequestOptions): Promise<UrlResponse> {
    return this.post<UrlResponse>(this.path('subscription', 'checkout'), undefined, options)
  }

  getSubscription(options?: RequestOptions): Promise<AiSubscription> {
    return this.get<AiSubscription>(this.path('subscription'), options)
  }

  createUploadUrl(contentType: ImageContentType = 'image/jpeg', options?: RequestOptions): Promise<UploadTarget> {
    return this.post<UploadTarget>(this.path('upload-url'), { content_type: contentType }, options)
  }

  createGeneration(body: GenerationRequest, options?: RequestOptions): Promise<Generation> {
    return this.post<Generation>(this.path('generations'), body, options)
  }

  getGeneration(id: string, options?: RequestOptions): Promise<Generation> {
    return this.get<Generation>(this.path('generations', id), options)
  }
}

export const aiApi = new AiApi()
