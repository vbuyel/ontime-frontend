import type { FieldValues, Path, UseFormReturn } from 'react-hook-form'
import { AreaField, type AreaFieldProps } from '@/ui/AreaField.tsx'
import { TextField, type TextFieldProps } from '@/ui/TextField.tsx'

/** Binds a field to a react-hook-form field: registration, its error, disabled while submitting. */
type Bound<T extends FieldValues> = { form: UseFormReturn<T>; name: Path<T> }

function fieldError<T extends FieldValues>({ form, name }: Bound<T>): string | undefined {
  return form.getFieldState(name, form.formState).error?.message
}

type FormTextFieldProps<T extends FieldValues> = Omit<TextFieldProps, 'form' | 'name' | 'error'> & Bound<T>

export function FormTextField<T extends FieldValues>({ form, name, disabled, ...props }: FormTextFieldProps<T>) {
  const pending = form.formState.isSubmitting
  return (
    <TextField
      disabled={disabled ?? pending}
      error={fieldError({ form, name })}
      {...props}
      {...form.register(name)}
    />
  )
}

type FormAreaFieldProps<T extends FieldValues> = Omit<AreaFieldProps, 'form' | 'name' | 'error'> & Bound<T>

export function FormAreaField<T extends FieldValues>({ form, name, disabled, ...props }: FormAreaFieldProps<T>) {
  const pending = form.formState.isSubmitting
  return (
    <AreaField
      disabled={disabled ?? pending}
      error={fieldError({ form, name })}
      {...props}
      {...form.register(name)}
    />
  )
}
