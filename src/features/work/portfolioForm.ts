import { z } from 'zod'
import { isApiError } from '@/api/http.ts'
import type { ImageContentType } from '@/api/types.ts'
import { rateLimitText } from '@/features/entry/form.ts'
import { imageContentType } from '@/features/ai/upload.ts'

export const captionSchema = z.object({
  description: z.string().trim().max(500, 'Подпись не длиннее 500 символов'),
})

export type CaptionValues = z.infer<typeof captionSchema>

export const imageTypeText = 'Нужен файл JPEG или PNG.'

const wrongType = 'Only JPEG and PNG images are accepted'

function jpegBytes(bytes: Uint8Array): boolean {
  return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
}

function pngBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  )
}

/** Declared type and file bytes must both be JPEG or PNG. Otherwise no upload starts. */
export async function acceptedImage(file: File): Promise<ImageContentType | null> {
  const contentType = imageContentType(file)
  if (!contentType) return null
  let head: Uint8Array
  try {
    head = new Uint8Array(await file.slice(0, 8).arrayBuffer())
  } catch {
    return null
  }
  if (contentType === 'image/jpeg' && jpegBytes(head)) return 'image/jpeg'
  if (contentType === 'image/png' && pngBytes(head)) return 'image/png'
  return null
}

export type PortfolioFailure =
  | { kind: 'type'; text: string }
  | { kind: 'fields'; fields: Record<string, string> }
  | { kind: 'text'; text: string }

export function failureText(failure: PortfolioFailure): string {
  if (failure.kind === 'fields') return Object.values(failure.fields)[0] || 'Проверьте поля'
  return failure.text
}

export function portfolioFailure(error: unknown): PortfolioFailure {
  if (!isApiError(error) || error.status === 0) {
    if (error instanceof Error && error.message.trim() !== '' && !(error instanceof DOMException)) {
      return { kind: 'text', text: error.message }
    }
    return { kind: 'text', text: 'Нет соединения с сервером' }
  }
  if (error.status === 429) return { kind: 'text', text: rateLimitText(error.retryAfter ?? 0) }
  if (Object.keys(error.fields).length > 0) return { kind: 'fields', fields: { ...error.fields } }

  const detail = error.detail.trim()
  if (detail === wrongType) return { kind: 'type', text: imageTypeText }
  if (detail === 'Corrupt JPEG' || detail === 'Corrupt PNG') {
    return { kind: 'type', text: 'Файл повреждён. Нужен целый JPEG или PNG.' }
  }
  if (detail === 'File is too large') return { kind: 'text', text: 'Файл слишком большой.' }
  if (detail === 'Portfolio is full') return { kind: 'text', text: 'В портфолио больше нет места.' }
  if (detail === 'The file was not uploaded') return { kind: 'text', text: 'Файл не загрузился. Попробуйте ещё раз.' }
  if (detail === 'Object storage is not configured') return { kind: 'text', text: 'Хранилище фото сейчас не настроено.' }
  if (detail === 'Invalid storage key') return { kind: 'text', text: 'Не удалось подтвердить загрузку.' }
  if (detail === 'Personnel not found') return { kind: 'text', text: 'Мастер не найден.' }
  if (detail === 'Portfolio item not found') return { kind: 'text', text: 'Работа уже удалена.' }
  return { kind: 'text', text: detail || 'Запрос не выполнен' }
}
