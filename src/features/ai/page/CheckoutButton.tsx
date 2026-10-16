import { aiApi } from '@/api/ai.ts'
import { isApiError } from '@/api/http.ts'
import { BusyButton } from '@/ui/BusyButton.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { useRedirect } from '@/ui/useRedirect.ts'

function checkoutFailure(error: unknown): string {
  if (!isApiError(error)) return 'Нет соединения с сервером'
  if (error.status === 409 && error.detail === 'The AI subscription is not available') {
    return 'Подписка сейчас недоступна.'
  }
  if (error.status === 429) {
    return error.retryAfter != null && error.retryAfter > 0
      ? `Слишком много попыток. Повторите через ${error.retryAfter} с.`
      : 'Слишком много попыток.'
  }
  return error.detail || 'Не удалось открыть оплату'
}

const CHECKOUT = {
  request: () => aiApi.checkoutSubscription({ auth: true }),
  describe: checkoutFailure,
  badUrlText: 'Не удалось открыть оплату',
}

function AwaitingPayment() {
  return (
    <p className="ai__note" role="status">
      Оплата ещё не подтверждена. Доступ появится, когда она пройдёт.
    </p>
  )
}

export function CheckoutButton({ returnedFromCheckout }: { returnedFromCheckout: boolean }) {
  const action = useRedirect(CHECKOUT)
  return (
    <div className="ai__checkout">
      {action.error ? <ErrorMessage>{action.error}</ErrorMessage> : null}
      {returnedFromCheckout && !action.error ? <AwaitingPayment /> : null}
      <BusyButton
        variant="normal"
        pending={action.pending}
        busyLabel="Открываем оплату…"
        onClick={() => void action.open()}
      >
        Оформить подписку
      </BusyButton>
    </div>
  )
}
