import { request } from '@/api/http.ts'
import type { RequestOptions } from '@/api/http.ts'
import type {
  AiSubscription,
  CameraTicket,
  Generation,
  GenerationRequest,
  ImageContentType,
  UploadTarget,
  UrlResponse,
} from '@/api/types.ts'

export function checkoutAiSubscription(options?: RequestOptions): Promise<UrlResponse> {
  return request<UrlResponse>('POST', '/ai/subscription/checkout', options)
}

export function getAiSubscription(options?: RequestOptions): Promise<AiSubscription> {
  return request<AiSubscription>('GET', '/ai/subscription', options)
}

/** Short-lived ticket for the live camera WebSocket (`/stream?ticket=…`). */
export function createCameraTicket(options?: RequestOptions): Promise<CameraTicket> {
  return request<CameraTicket>('POST', '/ai/camera-ticket', options)
}

export function createAiUploadUrl(
  contentType: ImageContentType = 'image/jpeg',
  options?: RequestOptions,
): Promise<UploadTarget> {
  return request<UploadTarget>('POST', '/ai/upload-url', {
    ...options,
    body: { content_type: contentType },
  })
}

export function createGeneration(body: GenerationRequest, options?: RequestOptions): Promise<Generation> {
  return request<Generation>('POST', '/ai/generations', { ...options, body })
}

export function getGeneration(id: string, options?: RequestOptions): Promise<Generation> {
  return request<Generation>('GET', `/ai/generations/${encodeURIComponent(id)}`, options)
}
