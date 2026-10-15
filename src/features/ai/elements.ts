import type { AiElement } from '@/api/types.ts'

/** What a client can ask to change. The ids are the API's; the order is the order on screen. */
export const AI_ELEMENTS: ReadonlyArray<{ id: AiElement; label: string }> = [
  { id: 'hairstyle', label: 'Причёска' },
  { id: 'hair_color', label: 'Цвет волос' },
  { id: 'beard', label: 'Борода и усы' },
  { id: 'brows', label: 'Брови' },
  { id: 'lashes', label: 'Ресницы' },
  { id: 'makeup', label: 'Макияж' },
  { id: 'nails', label: 'Ногти' },
]

/** Adds or removes ``id``, keeping the on-screen order. */
export function toggleElement(current: AiElement[], id: AiElement): AiElement[] {
  const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
  return AI_ELEMENTS.map((item) => item.id).filter((item) => next.includes(item))
}
