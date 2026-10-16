import { z } from 'zod'

export const promptHint = 'От 3 до 1000 символов'

export const aiSchema = z
  .object({
    prompt: z.string().trim().max(1000, promptHint),
    service_id: z.string(),
    consent: z.boolean(),
    // With extra photos the look comes from them, so the description becomes optional.
    has_references: z.boolean(),
  })
  .refine((values) => values.has_references || values.prompt.length >= 3, {
    message: promptHint,
    path: ['prompt'],
  })

export type AiValues = z.infer<typeof aiSchema>

export const referenceNeedsElements =
  'Отметьте, что взять с каждого дополнительного фото.'

export const consentRequired = 'Поставьте галочку согласия, чтобы отправить фото.'
