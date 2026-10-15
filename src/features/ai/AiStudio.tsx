import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type FormEvent } from 'react'
import { createAiUploadUrl, createGeneration, getGeneration } from '@/api/ai.ts'
import { isApiError } from '@/api/http.ts'
import type { AiElement, Generation, GenerationReference } from '@/api/types.ts'
import { Button } from '@/ui/Button.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { AI_ELEMENTS, toggleElement } from './elements.ts'
import { aiSchema, consentRequired, promptHint, referenceNeedsElements } from './form.ts'
import { readAiSession, rememberGeneration, subscribeAiSession, syncGeneration } from './session.ts'
import { imageContentType, normalizeUploadUrl, uploadAiPhoto } from './upload.ts'

const MAX_PHOTO_BYTES = 10 * 1024 * 1024
const POLL_MS = 2000
/** The model takes four images in all: the client's photo plus three references. */
const MAX_REFERENCES = 3
/** Stands for "no photo": the request is only words. */
const TEXT_ONLY = 'text'

type Reference = { file: File; take: AiElement[] }

function isFinished(generation: Generation | null | undefined): boolean {
  return generation?.status === 'succeeded' || generation?.status === 'failed'
}

type AiStudioProps = {
  /** A photo supplied by the caller (e.g. a camera snapshot). Hides the file picker. */
  photo?: File | null
  /** Let the client attach extra photos (e.g. a haircut example) and pick what to take from each. */
  allowReferences?: boolean
}

function photoProblem(file: File): string | null {
  if (imageContentType(file) === null) return 'Нужен файл JPEG или PNG.'
  if (file.size > MAX_PHOTO_BYTES) return 'Фото больше 10 МБ.'
  return null
}

/**
 * (Photo) -> prompt -> queued generation -> polled result. No live stream.
 * Words alone make an image of exactly those words; with a photo only what is named changes.
 */
export function AiStudio({ photo, allowReferences = false }: AiStudioProps = {}) {
  const queryClient = useQueryClient()
  const session = useSyncExternalStore(subscribeAiSession, readAiSession)
  const current = session.current

  const [picked, setPicked] = useState<File | null>(null)
  const external = photo !== undefined
  const file = external ? photo : picked
  const setFile = setPicked
  const [references, setReferences] = useState<Reference[]>([])
  const [elements, setElements] = useState<AiElement[]>([])
  const [prompt, setPrompt] = useState('')
  const [consent, setConsent] = useState(false)
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  // The photo the current generation was made from. A different photo starts a clean pane.
  const [submitted, setSubmitted] = useState<File | typeof TEXT_ONLY | null>(null)
  const abort = useRef<AbortController | null>(null)

  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file])
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview)
  }, [preview])
  useEffect(() => () => abort.current?.abort(), [])

  const referencePreviews = useMemo(() => references.map((item) => URL.createObjectURL(item.file)), [references])
  useEffect(
    () => () => {
      for (const url of referencePreviews) URL.revokeObjectURL(url)
    },
    [referencePreviews],
  )

  const currentId = current?.id
  const polled = useQuery<Generation>({
    queryKey: ['ai', 'generation', currentId],
    enabled: currentId != null && !isFinished(current),
    refetchInterval: (query) => (isFinished(query.state.data) ? false : POLL_MS),
    queryFn: ({ signal }) => getGeneration(currentId as string, { auth: true, signal }),
  })

  useEffect(() => {
    if (!polled.data) return
    syncGeneration(polled.data)
    if (isFinished(polled.data)) {
      void queryClient.invalidateQueries({ queryKey: ['ai', 'subscription'] })
    }
  }, [polled.data, queryClient])

  const busy = pending || (current != null && !isFinished(current))
  const subject = file ?? TEXT_ONLY
  const shown = submitted === subject ? current : null

  function onFile(next: File | null) {
    setFailure(null)
    const problem = next ? photoProblem(next) : null
    if (problem) {
      setFile(null)
      setFailure(problem)
      return
    }
    setFile(next)
  }

  function onReferences(picked: File[]) {
    setFailure(null)
    const problem = picked.map(photoProblem).find((text) => text !== null)
    if (problem) {
      setFailure(problem)
      return
    }
    const room = MAX_REFERENCES - references.length
    if (picked.length > room) setFailure(`Можно добавить не больше ${MAX_REFERENCES} фото.`)
    setReferences((current) => [
      ...current,
      ...picked.slice(0, Math.max(0, room)).map((item) => ({ file: item, take: [] })),
    ])
  }

  function toggleTake(target: Reference, id: AiElement) {
    setReferences((current) =>
      current.map((item) => (item === target ? { ...item, take: toggleElement(item.take, id) } : item)),
    )
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setFailure(null)
    // A photo handed in by the caller (camera) is required; otherwise words alone are fine.
    if (external && !file) {
      setFailure('Сначала сделайте снимок.')
      return
    }
    const extra = allowReferences && file ? references : []
    const parsed = aiSchema.safeParse({ prompt, service_id: '', consent, has_references: extra.length > 0 })
    if (!parsed.success) {
      setFailure(parsed.error.issues[0]?.message ?? promptHint)
      return
    }
    if (extra.some((item) => item.take.length === 0)) {
      setFailure(referenceNeedsElements)
      return
    }
    if (file && !parsed.data.consent) {
      setFailure(consentRequired)
      return
    }
    const contentType = file ? imageContentType(file) : null
    if (file && contentType === null) return

    abort.current?.abort()
    const controller = new AbortController()
    abort.current = controller
    setPending(true)
    try {
      let body: Parameters<typeof createGeneration>[0] = { prompt: parsed.data.prompt }
      if (file && contentType) {
        const target = await createAiUploadUrl(contentType, { auth: true, signal: controller.signal })
        await uploadAiPhoto(target, file, controller.signal)
        const uploaded: GenerationReference[] = []
        for (const item of extra) {
          const itemType = imageContentType(item.file)
          if (itemType === null) continue
          const itemTarget = await createAiUploadUrl(itemType, { auth: true, signal: controller.signal })
          await uploadAiPhoto(itemTarget, item.file, controller.signal)
          uploaded.push({ storage_key: itemTarget.storage_key, take: item.take })
        }
        body = {
          ...body,
          source_storage_key: target.storage_key,
          ...(uploaded.length > 0 ? { references: uploaded } : {}),
          ...(elements.length > 0 ? { elements } : {}),
          consent_photo_processing: true,
        }
      }
      const generation = await createGeneration(body, { auth: true, signal: controller.signal })
      rememberGeneration(generation)
      // The result is shown next to this very photo (or alone for words), so it stays on screen.
      setSubmitted(subject)
    } catch (error) {
      if (controller.signal.aborted) return
      setFailure(generationFailure(error))
    } finally {
      setPending(false)
    }
  }

  return (
    <form className="ai__studio-form" onSubmit={(e) => void onSubmit(e)} noValidate>
      {external ? null : (
        <>
          <div className="ai__field">
            <span>1. Ваше фото (необязательно, JPEG или PNG, до 10 МБ)</span>
            <label className={`ai__file-pick${busy ? ' ai__file-pick--disabled' : ''}`}>
              <input
                className="ai__file-input"
                type="file"
                accept="image/jpeg,image/png"
                disabled={busy}
                onChange={(e) => {
                  onFile(e.target.files?.[0] ?? null)
                  // Picking the same file again must still fire onChange.
                  e.target.value = ''
                }}
              />
              <span className="ai__file-button">{file ? 'Заменить' : 'Выбрать фото'}</span>
              <span className={`ai__file-name${file ? ' ai__file-name--chosen' : ''}`}>
                {file ? file.name : 'Файл не выбран'}
              </span>
            </label>
          </div>
        </>
      )}

      {preview ? (
        <div className="ai__compare">
          <figure className="ai__pane">
            <img src={preview} alt="Ваше фото" />
            <figcaption>Ваше фото</figcaption>
          </figure>
          <ResultPane generation={shown} />
        </div>
      ) : shown ? (
        <div className="ai__compare ai__compare--single">
          <ResultPane generation={shown} />
        </div>
      ) : null}

      {file ? (
        <div className="ai__field">
          <span>Что меняем на вашем фото (необязательно)</span>
          <p className="ai__hint">
            Отметьте — и всё остальное на фото останется без изменений.
          </p>
          <ElementChips
            label="Что меняем"
            selected={elements}
            disabled={busy}
            onToggle={(id) => setElements((current) => toggleElement(current, id))}
          />
        </div>
      ) : null}

      {allowReferences && file ? (
        <div className="ai__field">
          <span>Дополнительные фото (необязательно, до {MAX_REFERENCES})</span>
          <p className="ai__hint">
            Например, пример стрижки или цвета. С каждого фото возьмём только то, что вы отметите, а
            лицо и всё остальное останется с вашего снимка.
          </p>
          {references.length > 0 ? (
            <ul className="ai__refs">
              {references.map((item, index) => (
                <li key={referencePreviews[index]} className="ai__ref">
                  <div className="ai__ref-photo">
                    <img src={referencePreviews[index]} alt={`Дополнительное фото ${index + 1}`} />
                    <button
                      type="button"
                      className="ai__ref-remove"
                      aria-label={`Убрать фото ${index + 1}`}
                      disabled={busy}
                      onClick={() => setReferences((current) => current.filter((other) => other !== item))}
                    >
                      ×
                    </button>
                  </div>
                  <div className="ai__ref-take">
                    <span>Что взять с этого фото</span>
                    <ElementChips
                      label={`Что взять с фото ${index + 1}`}
                      selected={item.take}
                      disabled={busy}
                      onToggle={(id) => toggleTake(item, id)}
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
          {references.length < MAX_REFERENCES ? (
            <label className={`ai__file-pick${busy ? ' ai__file-pick--disabled' : ''}`}>
              <input
                className="ai__file-input"
                type="file"
                accept="image/jpeg,image/png"
                multiple
                disabled={busy}
                onChange={(e) => {
                  onReferences(Array.from(e.target.files ?? []))
                  e.target.value = ''
                }}
              />
              <span className="ai__file-button">Добавить фото</span>
              <span className="ai__file-name">JPEG или PNG, до 10 МБ</span>
            </label>
          ) : null}
        </div>
      ) : null}

      <label className="ai__field">
        <span>{external ? 'Какой образ хотите увидеть' : '2. Какой образ хотите увидеть'}</span>
        <textarea
          rows={3}
          maxLength={1000}
          value={prompt}
          disabled={busy}
          placeholder={
            allowReferences && file && references.length > 0
              ? 'Необязательно: возьмём только отмеченное на дополнительных фото'
              : 'Например: короткое каре, тёплый русый'
          }
          onChange={(e) => setPrompt(e.target.value)}
        />
      </label>

      {file ? (
        <label className="ai__consent">
          <input
            type="checkbox"
            checked={consent}
            disabled={busy}
            onChange={(e) => setConsent(e.target.checked)}
          />
          <span>
            {allowReferences
              ? 'Согласен(на) на обработку фото. Оригиналы удаляются сразу после генерации.'
              : 'Согласен(на) на обработку фото. Оригинал удаляется сразу после генерации.'}
          </span>
        </label>
      ) : null}

      {failure ? <ErrorMessage>{failure}</ErrorMessage> : null}

      <Button type="submit" variant="primary" disabled={busy} aria-busy={busy || undefined}>
        {busy ? 'Генерируем…' : 'Сгенерировать образ'}
      </Button>

    </form>
  )
}

/** Toggle buttons for the elements a request is about. */
function ElementChips({
  label,
  selected,
  disabled,
  onToggle,
}: {
  label: string
  selected: AiElement[]
  disabled: boolean
  onToggle: (id: AiElement) => void
}) {
  return (
    <div className="ai__chips" role="group" aria-label={label}>
      {AI_ELEMENTS.map((item) => {
        const on = selected.includes(item.id)
        return (
          <button
            key={item.id}
            type="button"
            className={`ai__chip${on ? ' ai__chip--on' : ''}`}
            aria-pressed={on}
            disabled={disabled}
            onClick={() => onToggle(item.id)}
          >
            {item.label}
          </button>
        )
      })}
    </div>
  )
}

/** The right-hand pane next to the photo: waiting, in progress, failed or the finished image. */
function ResultPane({ generation }: { generation: Generation | null }) {
  if (generation?.status === 'succeeded' && generation.result_url) {
    return <SucceededResult generation={generation} url={normalizeUploadUrl(generation.result_url)} />
  }
  let text = 'Здесь появится результат'
  let tone: 'idle' | 'busy' | 'failed' = 'idle'
  if (generation?.status === 'queued') {
    text = 'В очереди…'
    tone = 'busy'
  } else if (generation?.status === 'running') {
    text = 'Генерируем образ, это занимает до минуты…'
    tone = 'busy'
  } else if (generation?.status === 'failed') {
    text = failedText(generation.error)
    tone = 'failed'
  }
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

function SucceededResult({ generation, url }: { generation: Generation; url: string }) {
  const [saving, setSaving] = useState(false)
  const [saveFailure, setSaveFailure] = useState<string | null>(null)

  async function save() {
    if (saving) return
    setSaving(true)
    setSaveFailure(null)
    try {
      // Fetched as a blob: the `download` attribute is ignored for cross-origin links.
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
    } catch {
      // Storage may not allow this origin: let the browser open the image so it can be saved.
      window.open(url, '_blank', 'noopener')
      setSaveFailure('Не удалось сохранить автоматически: изображение открыто в новой вкладке.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <figure className="ai__pane ai__result">
      <img src={url} alt={`Результат: ${generation.prompt}`} />
      <figcaption>Результат</figcaption>
      <p className="ai__result-note" role="alert">
        Обязательно проконсультируйтесь с мастером
      </p>
      <Button variant="primary" disabled={saving} aria-busy={saving || undefined} onClick={() => void save()}>
        {saving ? 'Сохраняем…' : 'Сохранить изображение'}
      </Button>
      {saveFailure ? <ErrorMessage>{saveFailure}</ErrorMessage> : null}
    </figure>
  )
}

function failedText(error: string | null): string {
  if (error?.startsWith('rejected')) return 'Запрос отклонён системой безопасности. Измените описание или фото.'
  return 'Не удалось сгенерировать образ. Попробуйте ещё раз.'
}

function generationFailure(error: unknown): string {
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
