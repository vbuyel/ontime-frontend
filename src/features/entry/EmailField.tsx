import type { FieldValues, Path, UseFormReturn } from 'react-hook-form'
import { FormTextField } from '@/ui/FormFields.tsx'

type EmailFieldProps<T extends FieldValues> = {
  form: UseFormReturn<T>
  autoFocus?: boolean
}

/** The e-mail input shared by the entry and login forms. */
export function EmailField<T extends FieldValues>({ form, autoFocus }: EmailFieldProps<T>) {
  return (
    <FormTextField
      form={form}
      name={'email' as Path<T>}
      label="Почта"
      type="email"
      autoComplete="email"
      autoCapitalize="none"
      spellCheck={false}
      autoFocus={autoFocus}
    />
  )
}
