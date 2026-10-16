import type { PositionState } from '@/features/catalog/useCurrentPosition.ts'
import { Button } from '@/ui/Button.tsx'

const deniedText =
  'Нет доступа к местоположению. Разрешите его в настройках браузера. Пока услуги отсортированы по стоимости.'
const unavailableText = 'Не удалось определить местоположение. Пока услуги отсортированы по стоимости.'

/** The "nearest" sort's own state: locating, or why it fell back to sorting by price. */
export function NearbyStatus({ state, retry }: { state: PositionState; retry: () => void }) {
  if (state.status === 'idle' || state.status === 'ready') return null
  if (state.status === 'pending') {
    return (
      <p className="storefront__geo" role="status">
        Определяем ваше местоположение…
      </p>
    )
  }
  return (
    <div className="storefront__geo" role="status">
      <span>{state.status === 'denied' ? deniedText : unavailableText}</span>
      <Button type="button" variant="quiet" onClick={retry}>
        Повторить
      </Button>
    </div>
  )
}
