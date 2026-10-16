import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { AiElement, Generation, ImageContentType } from '@/api/types.ts'
import { rememberGeneration } from '@/features/ai/session.ts'
import {
  useCurrentGeneration,
  useOwnPhoto,
  useReferences,
} from '@/features/ai/studio/hooks.ts'
import { checkDraft, generationFailure, isFinished, startGeneration } from '@/features/ai/studio/request.ts'

/** Stands for "no photo": the request is only words. */
const TEXT_ONLY = 'text'

export type StudioOptions = { photo?: File | null; allowReferences: boolean }

/** A new request cancels the one still uploading; leaving the page cancels it too. */
function useAbortable() {
  const abort = useRef<AbortController | null>(null)
  useEffect(() => () => abort.current?.abort(), [])
  return () => {
    abort.current?.abort()
    const controller = new AbortController()
    abort.current = controller
    return controller.signal
  }
}

/** Everything the client fills in. */
function useDraft({ photo, allowReferences }: StudioOptions) {
  const [failure, setFailure] = useState<string | null>(null)
  const own = useOwnPhoto(photo, setFailure)
  const refs = useReferences(setFailure)
  const [elements, setElements] = useState<AiElement[]>([])
  const [prompt, setPrompt] = useState('')
  const [consent, setConsent] = useState(false)
  const extra = allowReferences && own.file ? refs.references : []
  return { ...own, refs, extra, elements, setElements, prompt, setPrompt, consent, setConsent, failure, setFailure }
}

export type DraftState = ReturnType<typeof useDraft>

function photosOf(draft: DraftState, contentType: ImageContentType | null) {
  return { file: draft.file, contentType, extra: draft.extra, elements: draft.elements }
}

/** The checked draft; otherwise its problem is shown (or nothing, for an unreadable photo). */
function readyDraft(draft: DraftState) {
  draft.setFailure(null)
  const checked = checkDraft(draft)
  if ('problem' in checked) draft.setFailure(checked.problem)
  return 'prompt' in checked ? checked : null
}

/** One request at a time; a failure (unless cancelled) is reported through `onFailure`. */
function useRunner(onFailure: (text: string) => void) {
  const [pending, setPending] = useState(false)
  const nextSignal = useAbortable()
  async function run(task: (signal: AbortSignal) => Promise<void>) {
    const signal = nextSignal()
    setPending(true)
    try {
      await task(signal)
    } catch (error) {
      if (!signal.aborted) onFailure(generationFailure(error))
    } finally {
      setPending(false)
    }
  }
  return { pending, run }
}

/** Sending the draft. The result stays next to the photo it was made from (or alone for words). */
function useSend(draft: DraftState, current: Generation | null) {
  const runner = useRunner(draft.setFailure)
  const busy = runner.pending || (current != null && !isFinished(current))
  // The photo the current generation was made from. A different photo starts a clean pane.
  const [submitted, setSubmitted] = useState<File | typeof TEXT_ONLY | null>(null)
  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    const checked = readyDraft(draft)
    if (!checked) return
    await runner.run(async (signal) => {
      rememberGeneration(await startGeneration(checked.prompt, photosOf(draft, checked.contentType), signal))
      setSubmitted(draft.file ?? TEXT_ONLY)
    })
  }
  return { busy, submitted, onSubmit }
}

/** (Photo) -> prompt -> queued generation -> polled result. */
export function useStudio(options: StudioOptions) {
  const draft = useDraft(options)
  const current = useCurrentGeneration()
  const send = useSend(draft, current)
  const shown = send.submitted === (draft.file ?? TEXT_ONLY) ? current : null
  return { draft, busy: send.busy, shown, onSubmit: send.onSubmit }
}

export type Studio = ReturnType<typeof useStudio>
