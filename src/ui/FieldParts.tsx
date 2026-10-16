import { useId } from 'react'

export type FieldIds = {
  id: string
  hintId: string
  errorId: string
  describedBy: string | undefined
}

/** Ids of a field and of its hint / error, joined into `aria-describedby`. */
export function useFieldIds(hint?: string, error?: string, extraDescribedBy?: string): FieldIds {
  const id = useId()
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedBy = [extraDescribedBy, error ? errorId : '', hint ? hintId : '']
    .filter(Boolean)
    .join(' ')
  return { id, hintId, errorId, describedBy: describedBy || undefined }
}

export function FieldLabel({ ids, label }: { ids: FieldIds; label: string }) {
  return (
    <label className="field__label" htmlFor={ids.id}>
      {label}
    </label>
  )
}

export function FieldMessages({ ids, hint, error }: { ids: FieldIds; hint?: string; error?: string }) {
  return (
    <>
      {hint ? (
        <p id={ids.hintId} className="field__hint">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={ids.errorId} className="field__error">
          {error}
        </p>
      ) : null}
    </>
  )
}
