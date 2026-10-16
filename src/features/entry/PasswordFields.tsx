import type { FieldValues, Path, UseFormReturn } from 'react-hook-form'
import { passwordHint } from '@/features/entry/form.ts'
import { FormTextField } from '@/ui/FormFields.tsx'

type PasswordFieldsProps<T extends FieldValues> = {
  form: UseFormReturn<T>
  label?: string
  autoFocus?: boolean
}

const PASSWORD_INPUT = {
  type: 'password',
  autoComplete: 'new-password',
  autoCapitalize: 'none',
  spellCheck: false,
} as const

/** The password and its confirmation, as every registration and reset form asks for them. */
export function PasswordFields<T extends FieldValues>({ form, label = 'Пароль', autoFocus }: PasswordFieldsProps<T>) {
  const password = 'password' as Path<T>
  const confirmation = 'password_confirmation' as Path<T>
  return (
    <>
      <FormTextField
        form={form}
        name={password}
        label={label}
        hint={passwordHint}
        autoFocus={autoFocus}
        {...PASSWORD_INPUT}
      />
      <FormTextField form={form} name={confirmation} label="Подтверждение пароля" {...PASSWORD_INPUT} />
    </>
  )
}
