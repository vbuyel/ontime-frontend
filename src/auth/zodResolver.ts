import type { FieldErrors, FieldValues, Resolver } from 'react-hook-form'
import type { z } from 'zod'

export function zodResolver<Schema extends z.ZodType>(
  schema: Schema,
): Resolver<z.input<Schema> & FieldValues, unknown, z.output<Schema> & FieldValues> {
  return (values) => {
    const parsed = schema.safeParse(values)
    if (parsed.success) {
      return { values: parsed.data as z.output<Schema> & FieldValues, errors: {} }
    }

    const errors: Record<string, { type: string; message: string }> = {}
    for (const issue of parsed.error.issues) {
      const path = issue.path.map(String).join('.')
      if (path === '' || errors[path]) continue
      errors[path] = { type: issue.code, message: issue.message }
    }

    return {
      values: {} as Record<string, never>,
      errors: errors as FieldErrors<z.input<Schema> & FieldValues>,
    }
  }
}
