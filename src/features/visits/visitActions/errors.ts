import { isApiError } from '@/api/http.ts'

const windowEndedDetail = 'The confirmation window for this booking has ended'
const holdExpiredDetail = 'The hold on this booking has expired'
const cardMissingDetail = 'Save a card before this booking can be confirmed'
const alreadyReviewedDetail = 'This visit has already been reviewed'

const expiredMarkers = ['has expired', 'confirmation window', "Cannot change 'expired'", 'Cannot change "expired"']

export function finishErrorText(error: unknown): string {
  if (!isApiError(error) || error.status === 0) return 'Нет соединения с сервером'
  if (error.status === 403 || error.status === 404) return 'Эта запись вам недоступна.'
  const detail = error.detail.trim()
  if (/before it starts|has not started|not started yet/i.test(detail)) return 'Визит ещё не начался.'
  return detail || 'Запрос не выполнен'
}

function confirmationRefusal(detail: string): string | null {
  const text = detail.trim()
  const expired =
    text === windowEndedDetail || text === holdExpiredDetail || expiredMarkers.some((marker) => text.includes(marker))
  return expired ? 'Срок подтверждения вышел. Запись не подтверждена.' : null
}

export function confirmErrorText(error: unknown): string {
  if (!isApiError(error) || error.status === 0) return 'Нет соединения с сервером'
  const missed = confirmationRefusal(error.detail)
  if (missed) return missed
  if (error.detail === cardMissingDetail) return 'Сначала нужно сохранить карту. Запись не подтверждена.'
  return error.detail || 'Запись не подтверждена.'
}

export function isAlreadyReviewed(error: unknown): boolean {
  return isApiError(error) && (error.status === 409 || error.detail === alreadyReviewedDetail)
}

/** The review rules the server enforces, in the client's words; null for anything else. */
export function reviewRefusal(error: unknown): string | null {
  if (!isApiError(error)) return null
  if (error.detail.startsWith('Reviews are accepted for')) {
    return 'Отзыв можно оставить не позже двух дней после конца визита.'
  }
  if (error.detail === 'Only a completed visit can be reviewed') {
    return 'Отзыв можно оставить только по завершённому визиту.'
  }
  return null
}
