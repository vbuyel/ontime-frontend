import { useState, type ComponentProps } from 'react'

import { FieldLabel, FieldMessages, useFieldIds, type FieldIds } from '@/ui/FieldParts.tsx'

type InputProps = Omit<ComponentProps<'input'>, 'id' | 'className' | 'size'>

export type TextFieldProps = InputProps & {
  label: string
  hint?: string
  error?: string
}

export function TextField({ label, hint, error, ...inputProps }: TextFieldProps) {
  const ids = useFieldIds(hint, error, inputProps['aria-describedby'])
  return (
    <div className="field">
      <FieldLabel ids={ids} label={label} />
      {inputProps.type === 'password' ? (
        <PasswordControl ids={ids} error={error} inputProps={inputProps} />
      ) : (
        <Control ids={ids} error={error} inputProps={inputProps} className="field__control" />
      )}
      <FieldMessages ids={ids} hint={hint} error={error} />
    </div>
  )
}

type ControlProps = {
  ids: FieldIds
  error?: string
  inputProps: InputProps
  className?: string
  type?: string
}

function Control({ ids, error, inputProps, className, type }: ControlProps) {
  return (
    <input
      {...inputProps}
      id={ids.id}
      type={type ?? inputProps.type}
      className={className}
      aria-invalid={error ? true : undefined}
      aria-describedby={ids.describedBy}
    />
  )
}

function PasswordControl({ ids, error, inputProps }: ControlProps) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="field__control-wrap">
      <Control
        ids={ids}
        error={error}
        inputProps={inputProps}
        className="field__control field__control--reveal"
        type={visible ? 'text' : inputProps.type}
      />
      <RevealButton visible={visible} onToggle={() => setVisible((current) => !current)} />
    </div>
  )
}

function RevealButton({ visible, onToggle }: { visible: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      className="field__reveal"
      aria-label={visible ? 'Скрыть пароль' : 'Показать пароль'}
      aria-pressed={visible}
      onClick={onToggle}
    >
      <EyeIcon slashed={visible} />
    </button>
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
