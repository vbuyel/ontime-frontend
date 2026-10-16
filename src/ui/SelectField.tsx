import { type ComponentProps } from 'react'

import { FieldLabel, FieldMessages, useFieldIds } from '@/ui/FieldParts.tsx'

type SelectOption = {
  value: string
  label: string
}

type SelectFieldProps = Omit<ComponentProps<'select'>, 'id' | 'className' | 'children' | 'size'> & {
  label: string
  options: readonly SelectOption[]
  hint?: string
  error?: string
  placeholder?: string
}

export function SelectField({ label, options, hint, error, placeholder, ...selectProps }: SelectFieldProps) {
  const ids = useFieldIds(hint, error)
  return (
    <div className="field">
      <FieldLabel ids={ids} label={label} />
      <select
        {...selectProps}
        id={ids.id}
        className="field__control"
        aria-invalid={error ? true : undefined}
        aria-describedby={ids.describedBy}
      >
        <Options options={options} placeholder={placeholder} />
      </select>
      <FieldMessages ids={ids} hint={hint} error={error} />
    </div>
  )
}

function Options({ options, placeholder }: { options: readonly SelectOption[]; placeholder?: string }) {
  return (
    <>
      {placeholder ? <option value="">{placeholder}</option> : null}
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </>
  )
}
