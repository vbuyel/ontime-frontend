import { useState } from 'react'
import type { Generation } from '@/api/types.ts'
import { failedText } from '@/features/ai/studio/request.ts'
import { normalizeUploadUrl } from '@/features/ai/upload.ts'
import { BusyButton } from '@/ui/BusyButton.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'

type Tone = 'idle' | 'busy' | 'failed'

function paneState(generation: Generation | null): { text: string; tone: Tone } {
  if (generation?.status === 'queued') return { text: 'В очереди…', tone: 'busy' }
  if (generation?.status === 'running') return { text: 'Генерируем образ, это занимает до минуты…', tone: 'busy' }
  if (generation?.status === 'failed') return { text: failedText(generation.error), tone: 'failed' }
  return { text: 'Здесь появится результат', tone: 'idle' }
}

/** The right-hand pane next to the photo: waiting, in progress, failed or the finished image. */
export function ResultPane({ generation }: { generation: Generation | null }) {
  if (generation?.status === 'succeeded' && generation.result_url) {
    return <SucceededResult generation={generation} url={normalizeUploadUrl(generation.result_url)} />
  }
  const { text, tone } = paneState(generation)
  return (
    <div
      className={`ai__pane ai__pane--empty ai__pane--${tone}`}
      role={tone === 'failed' ? 'alert' : 'status'}
      aria-busy={tone === 'busy' || undefined}
    >
      {tone === 'busy' ? <span className="ai__spinner" aria-hidden="true" /> : null}
      <p>{text}</p>
    </div>
  )
}

/** Fetched as a blob: the `download` attribute is ignored for cross-origin links. */
async function downloadImage(url: string) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(String(response.status))
  const blob = await response.blob()
  const extension = blob.type === 'image/png' ? 'png' : 'jpg'
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = `ontime-look.${extension}`
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000)
}

function useSaveImage(url: string) {
  const [saving, setSaving] = useState(false)
  const [saveFailure, setSaveFailure] = useState<string | null>(null)
  async function save() {
    if (saving) return
    setSaving(true)
    setSaveFailure(null)
    try {
      await downloadImage(url)
    } catch {
      // Storage may not allow this origin: let the browser open the image so it can be saved.
      window.open(url, '_blank', 'noopener')
      setSaveFailure('Не удалось сохранить автоматически: изображение открыто в новой вкладке.')
    } finally {
      setSaving(false)
    }
  }
  return { saving, saveFailure, save }
}

function SucceededResult({ generation, url }: { generation: Generation; url: string }) {
  const { saving, saveFailure, save } = useSaveImage(url)
  return (
    <figure className="ai__pane ai__result">
      <img src={url} alt={`Результат: ${generation.prompt}`} />
      <figcaption>Результат</figcaption>
      <p className="ai__result-note" role="alert">
        Обязательно проконсультируйтесь с мастером
      </p>
      <BusyButton variant="primary" pending={saving} busyLabel="Сохраняем…" onClick={() => void save()}>
        Сохранить изображение
      </BusyButton>
      {saveFailure ? <ErrorMessage>{saveFailure}</ErrorMessage> : null}
    </figure>
  )
}
