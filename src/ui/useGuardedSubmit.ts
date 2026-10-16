import type { FormEvent } from 'react'
import type { FieldValues, UseFormReturn } from 'react-hook-form'

/** Form `onSubmit` that validates with react-hook-form and ignores a second submit while saving. */
export function useGuardedSubmit<T extends FieldValues>(
  form: UseFormReturn<T>,
  save: (values: T) => Promise<void>,
) {
  const pending = form.formState.isSubmitting
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (pending) return
    void form.handleSubmit((values) => save(values))(event)
  }
}
