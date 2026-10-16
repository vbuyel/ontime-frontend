import {
  Compare,
  ConsentField,
  ElementsField,
  OwnPhotoPicker,
  PromptField,
} from '@/features/ai/studio/fields.tsx'
import { ReferencesField } from '@/features/ai/studio/ReferencesField.tsx'
import { useStudio } from '@/features/ai/studio/useStudio.ts'
import { BusyButton } from '@/ui/BusyButton.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'

type AiStudioProps = {
  /** A photo supplied by the caller (e.g. a camera snapshot). Hides the file picker. */
  photo?: File | null
  /** Let the client attach extra photos (e.g. a haircut example) and pick what to take from each. */
  allowReferences?: boolean
}

/**
 * (Photo) -> prompt -> queued generation -> polled result. No live stream.
 * Words alone make an image of exactly those words; with a photo only what is named changes.
 */
export function AiStudio({ photo, allowReferences = false }: AiStudioProps = {}) {
  const { draft, busy, shown, onSubmit } = useStudio({ photo, allowReferences })
  const { file } = draft
  return (
    <form className="ai__studio-form" onSubmit={(e) => void onSubmit(e)} noValidate>
      {draft.external ? null : <OwnPhotoPicker draft={draft} busy={busy} />}
      <Compare file={file} shown={shown} />
      {file ? <ElementsField draft={draft} busy={busy} /> : null}
      {allowReferences && file ? <ReferencesField refs={draft.refs} busy={busy} /> : null}
      <PromptField draft={draft} busy={busy} allowReferences={allowReferences} />
      {file ? <ConsentField draft={draft} busy={busy} allowReferences={allowReferences} /> : null}
      {draft.failure ? <ErrorMessage>{draft.failure}</ErrorMessage> : null}
      <BusyButton type="submit" variant="primary" pending={busy} busyLabel="Генерируем…">
        Сгенерировать образ
      </BusyButton>
    </form>
  )
}
