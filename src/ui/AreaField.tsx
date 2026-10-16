import { useId, type ComponentProps } from 'react'

export type AreaFieldProps = Omit<ComponentProps<'textarea'>, 'id' | 'className'> & {
  label: string
  hint?: string
  error?: string
}

function useAreaIds(hint: string | undefined, error: string | undefined) {
  const id = useId()
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedBy = [error ? errorId : '', hint ? hintId : ''].filter(Boolean).join(' ')
  return { id, hintId, errorId, describedBy }
}

export function AreaField({ label, hint, error, ...areaProps }: AreaFieldProps) {
  const { id, hintId, errorId, describedBy } = useAreaIds(hint, error)
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      <textarea
        {...areaProps}
        id={id}
        className="field__control field__control--area"
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
      />
      <AreaMessage id={hintId} className="field__hint" text={hint} />
      <AreaMessage id={errorId} className="field__error" text={error} />
    </div>
  )
}

function AreaMessage({ id, className, text }: { id: string; className: string; text?: string }) {
  if (!text) return null
  return (
    <p id={id} className={className}>
      {text}
    </p>
  )
}
