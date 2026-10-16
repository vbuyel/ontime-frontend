import { billingApi } from '@/api/billing.ts'
import { RedirectButton } from '@/features/manage/billing/RedirectButton.tsx'
import type { BillingPageState } from '@/features/manage/billing/useBillingPage.ts'
import { errorText } from '@/features/visits/useVisitFacts.ts'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { LoadingBlock } from '@/ui/LoadingBlock.tsx'
import { RetryBlock } from '@/ui/RetryBlock.tsx'

type ConnectStatus = { connected: boolean; charges_enabled: boolean; payouts_enabled: boolean }

function isConnectShape(status: { connected: unknown; charges_enabled: unknown; payouts_enabled: unknown }): boolean {
  return (
    typeof status.connected === 'boolean' &&
    typeof status.charges_enabled === 'boolean' &&
    typeof status.payouts_enabled === 'boolean'
  )
}

const returnNotes = {
  connect: 'Возврат из подключения выплат. Статус обновлён.',
  refresh: 'Ссылка на подключение истекла. Нажмите «Подключить выплаты» ещё раз.',
}

/** Stripe Connect: whether the salon takes card payments and receives payouts. */
export function ConnectSection({ page }: { page: BillingPageState }) {
  const kind = page.returnKind
  return (
    <section id="connect" className="billing-card manage__anchor" aria-label="Приём оплаты">
      <h2>Приём оплаты</h2>
      {kind === 'connect' || kind === 'refresh' ? (
        <p className="billing-card__note" role="status">
          {returnNotes[kind]}
        </p>
      ) : null}
      <ConnectState page={page} />
      <RedirectButton
        label="Подключить выплаты"
        busyLabel="Открываем подключение…"
        badUrlText="Не удалось открыть подключение выплат"
        request={() => billingApi.createConnectOnboardingLink({ auth: true })}
      />
    </section>
  )
}

function ConnectState({ page }: { page: BillingPageState }) {
  const { connect } = page
  if (connect.isPending) return <LoadingBlock className="manage__list" bars={[20, { height: 20, width: '60%' }]} />
  if (connect.isError) {
    const message = errorText(connect.error)
    return <RetryBlock className="manage__list" message={message} onRetry={() => void connect.refetch()} />
  }
  if (!connect.data) return null
  if (!isConnectShape(connect.data)) return <ErrorMessage>Сервер вернул непонятный ответ</ErrorMessage>
  return <ConnectFacts status={connect.data} />
}

function ConnectFacts({ status }: { status: ConnectStatus }) {
  return (
    <dl className="manage__facts">
      <dt>Подключено</dt>
      <dd>{status.connected ? 'Да' : 'Нет'}</dd>
      <dt>Оплаты клиентов</dt>
      <dd>{status.charges_enabled ? 'Идут' : 'Не идут'}</dd>
      <dt>Выплаты организации</dt>
      <dd>{status.payouts_enabled ? 'Идут' : 'Не идут'}</dd>
    </dl>
  )
}
