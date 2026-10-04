export function formatDuration(minutes: number): string {
  return `${minutes} мин`
}

/** Amount and currency as returned. No exchange conversion. */
export function formatPrice(cost: number, currency: string): string {
  return `${cost} ${currency}`
}

export function formatRating(avg: number, count: number): string {
  if (count <= 0) return 'Нет отзывов'
  const score = Number.isInteger(avg) ? String(avg) : avg.toFixed(1)
  return `${score} · ${count} ${reviewWord(count)}`
}

export function formatScore(rating: number): string {
  return `${rating} из 5`
}

function reviewWord(count: number): string {
  const abs = Math.abs(count) % 100
  const last = abs % 10
  if (abs > 10 && abs < 20) return 'отзывов'
  if (last === 1) return 'отзыв'
  if (last >= 2 && last <= 4) return 'отзыва'
  return 'отзывов'
}

export function serviceBookingPath(orgId: string, serviceId: string): string {
  return `/book?${new URLSearchParams({ org: orgId, service: serviceId }).toString()}`
}

export function personnelBookingPath(orgId: string, personnelId: string): string {
  return `/book?${new URLSearchParams({ org: orgId, personnel: personnelId }).toString()}`
}
