import type { ImageContentType, UploadTarget } from '@/api/types.ts'

const jpeg = new Set(['image/jpeg', 'image/jpg'])

export function imageContentType(file: File): ImageContentType | null {
  const type = file.type.toLowerCase()
  if (jpeg.has(type)) return 'image/jpeg'
  if (type === 'image/png') return 'image/png'
  if (type !== '') return null
  const name = file.name.toLowerCase()
  if (name.endsWith('.png')) return 'image/png'
  if (name.endsWith('.jpg') || name.endsWith('.jpeg')) return 'image/jpeg'
  return null
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

function normalizeUploadUrl(raw: string): string {
  try {
    const url = new URL(raw)
    if (url.hostname === 'rustfs') {
      url.hostname = 'localhost'
      return url.toString()
    }
    return raw
  } catch {
    return raw
  }
}

/** Posts the file to the presigned address. The file field goes last, as S3 requires. */
export async function uploadAiPhoto(target: UploadTarget, file: File, signal: AbortSignal): Promise<void> {
  const url = normalizeUploadUrl(target.upload.url)
  if (!isHttpUrl(url)) {
    throw new Error('Не удалось загрузить фото')
  }
  const body = new FormData()
  for (const [key, value] of Object.entries(target.upload.fields)) {
    body.append(key, value)
  }
  body.append('file', file)

  let response: Response
  try {
    response = await fetch(url, { method: 'POST', body, signal })
  } catch (error) {
    if (signal.aborted) throw error
    throw new Error('Нет соединения с сервером')
  }
  if (!response.ok) throw new Error('Не удалось загрузить фото')
}
