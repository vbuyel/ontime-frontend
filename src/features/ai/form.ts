import { z } from 'zod'

export const promptHint = 'От 3 до 1000 символов'

export const aiSchema = z.object({
  prompt: z.string().trim().min(3, promptHint).max(1000, promptHint),
  service_id: z.string(),
  consent: z.boolean(),
})

export type AiValues = z.infer<typeof aiSchema>

export const consentRequired = 'Поставьте галочку согласия, чтобы отправить фото.'
