import { aiApi } from '@/api/ai.ts'
import { isApiError } from '@/api/http.ts'
import type { AiElement, Generation, GenerationReference, ImageContentType } from '@/api/types.ts'
import { aiSchema, consentRequired, promptHint, referenceNeedsElements } from '@/features/ai/form.ts'
import { imageContentType, uploadAiPhoto } from '@/features/ai/upload.ts'

export const MAX_PHOTO_BYTES = 10 * 1024 * 1024
/** The model takes four images in all: the client's photo plus three references. */
export const MAX_REFERENCES = 3

export type Reference = { file: File; take: AiElement[] }

type CreateBody = Parameters<typeof aiApi.createGeneration>[0]

export function isFinished(generation: Generation | null | undefined): boolean {
  return generation?.status === 'succeeded' || generation?.status === 'failed'
}

export function photoProblem(file: File): string | null {
  if (imageContentType(file) === null) return 'Нужен файл JPEG или PNG.'
  if (file.size > MAX_PHOTO_BYTES) return 'Фото больше 10 МБ.'
  return null
}

/** What the client filled in. `extra` are the reference photos that will be sent. */
export type Draft = {
  external: boolean
  file: File | null
  extra: Reference[]
  prompt: string
  consent: boolean
}

export type Checked = { problem: string } | { silent: true } | { prompt: string; contentType: ImageContentType | null }

/** Why the draft cannot be sent (in the order the client should fix it), or what to send. */
export function checkDraft({ external, file, extra, prompt, consent }: Draft): Checked {
  // A photo handed in by the caller (camera) is required; otherwise words alone are fine.
  if (external && !file) return { problem: 'Сначала сделайте снимок.' }
  const values = { prompt, service_id: '', consent, has_references: extra.length > 0 }
  const parsed = aiSchema.safeParse(values)
  if (!parsed.success) return { problem: parsed.error.issues[0]?.message ?? promptHint }
  if (extra.some((item) => item.take.length === 0)) return { problem: referenceNeedsElements }
  if (file && !parsed.data.consent) return { problem: consentRequired }
  const contentType = file ? imageContentType(file) : null
  if (file && contentType === null) return { silent: true }
  return { prompt: parsed.data.prompt, contentType }
}

async function uploadPhoto(file: File, contentType: ImageContentType, signal: AbortSignal): Promise<string> {
  const target = await aiApi.createUploadUrl(contentType, { auth: true, signal })
  await uploadAiPhoto(target, file, signal)
  return target.storage_key
}

async function uploadReferences(extra: Reference[], signal: AbortSignal): Promise<GenerationReference[]> {
  const uploaded: GenerationReference[] = []
  for (const item of extra) {
    const itemType = imageContentType(item.file)
    if (itemType === null) continue
    uploaded.push({ storage_key: await uploadPhoto(item.file, itemType, signal), take: item.take })
  }
  return uploaded
}

type PhotoRequest = { file: File; contentType: ImageContentType; extra: Reference[]; elements: AiElement[] }

/** Uploads the client's photo and the references; the request then names them by storage key. */
async function withPhotos(body: CreateBody, photos: PhotoRequest, signal: AbortSignal): Promise<CreateBody> {
  const sourceKey = await uploadPhoto(photos.file, photos.contentType, signal)
  const uploaded = await uploadReferences(photos.extra, signal)
  return {
    ...body,
    source_storage_key: sourceKey,
    ...(uploaded.length > 0 ? { references: uploaded } : {}),
    ...(photos.elements.length > 0 ? { elements: photos.elements } : {}),
    consent_photo_processing: true,
  }
}

/** Starts a generation: words only, or the photo with what to change and what to take from references. */
export async function startGeneration(
  prompt: string,
  photos: Omit<PhotoRequest, 'file' | 'contentType'> & { file: File | null; contentType: ImageContentType | null },
  signal: AbortSignal,
): Promise<Generation> {
  const { file, contentType } = photos
  const base: CreateBody = { prompt }
  const body = file && contentType ? await withPhotos(base, { ...photos, file, contentType }, signal) : base
  return aiApi.createGeneration(body, { auth: true, signal })
}

export function failedText(error: string | null): string {
  if (error?.startsWith('rejected')) return 'Запрос отклонён системой безопасности. Измените описание или фото.'
  return 'Не удалось сгенерировать образ. Попробуйте ещё раз.'
}

export function generationFailure(error: unknown): string {
  if (error instanceof Error && !isApiError(error)) return error.message
  if (!isApiError(error)) return 'Нет соединения с сервером'
  if (error.status === 402) return 'Нужна активная подписка.'
  if (error.status === 429) {
    return error.retryAfter != null && error.retryAfter > 0
      ? `Лимит исчерпан. Повторите через ${error.retryAfter} с.`
      : 'Лимит генераций на сегодня исчерпан.'
  }
  return error.detail || 'Не удалось запустить генерацию'
}
