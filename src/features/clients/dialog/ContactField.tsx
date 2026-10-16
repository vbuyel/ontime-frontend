import type { ChangeEvent } from 'react'
import type { UseFormReturn } from 'react-hook-form'
import type { ClientFormValues } from '@/features/clients/form.ts'
import { TextField } from '@/ui/TextField.tsx'

type ContactFieldProps = {
  form: UseFormReturn<ClientFormValues>
  name: keyof ClientFormValues
  label: string
  type?: string
  autoComplete: string
  /** A shared profile: the field shows `lockedValue` and typing does not change it. */
  locked: boolean
  lockedValue: string
  describedBy?: string
  hint?: string
}

/** One of the client's contact fields, read-only (but focusable) while the profile is shared. */
export function ContactField({ form, name, locked, lockedValue, describedBy, ...props }: ContactFieldProps) {
  const field = form.register(name)
  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (!locked) return void field.onChange(event)
    event.target.value = lockedValue
  }
  return (
    <TextField
      {...props}
      readOnly={locked}
      data-locked={locked ? 'true' : undefined}
      aria-disabled={locked || undefined}
      aria-describedby={describedBy}
      error={form.formState.errors[name]?.message}
      {...field}
      onChange={onChange}
    />
  )
}
