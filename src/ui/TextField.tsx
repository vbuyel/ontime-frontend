import { useId, useState, type ComponentProps } from 'react'

type TextFieldProps = Omit<ComponentProps<'input'>, 'id' | 'className' | 'size'> & {
  label: string
  hint?: string
  error?: string
}

export function TextField({ label, hint, error, ...inputProps }: TextFieldProps) {
  const id = useId()
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedBy = [inputProps['aria-describedby'], error ? errorId : '', hint ? hintId : '']
    .filter(Boolean)
    .join(' ')
  const isPassword = inputProps.type === 'password'
  const [visible, setVisible] = useState(false)

  const control = (
    <input
      {...inputProps}
      id={id}
      type={isPassword && visible ? 'text' : inputProps.type}
      className={isPassword ? 'field__control field__control--reveal' : 'field__control'}
      aria-invalid={error ? true : undefined}
      aria-describedby={describedBy || undefined}
    />
  )

  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      {isPassword ? (
        <div className="field__control-wrap">
          {control}
          <button
            type="button"
            className="field__reveal"
            aria-label={visible ? 'Скрыть пароль' : 'Показать пароль'}
            aria-pressed={visible}
            onClick={() => setVisible((current) => !current)}
          >
            <EyeIcon slashed={visible} />
          </button>
        </div>
      ) : (
        control
      )}
      {hint ? (
        <p id={hintId} className="field__hint">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="field__error">
          {error}
        </p>
      ) : null}
    </div>
  )
}

function EyeIcon({ slashed }: { slashed: boolean }) {
  return (
    <svg className="field__reveal-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M2.2 12S6 6.5 12 6.5 21.8 12 21.8 12 18 17.5 12 17.5 2.2 12 2.2 12z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="2.4" fill="none" stroke="currentColor" strokeWidth="1.8" />
      {slashed ? (
        <path d="M4 5.5 19.5 19" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      ) : null}
    </svg>
  )
}
