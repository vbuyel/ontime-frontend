import { useNavigate } from 'react-router'
import type { AiSubscription } from '@/api/types.ts'
import { AiStudio } from '@/features/ai/AiStudio.tsx'
import { CheckoutButton } from '@/features/ai/page/CheckoutButton.tsx'
import { quotaLeft, type AiPageState } from '@/features/ai/page/useAiPage.ts'
import { formatMoney } from '@/features/visits/format.ts'
import { errorText } from '@/features/visits/useVisitFacts.ts'
import { Button } from '@/ui/Button.tsx'
import { RetryBlock } from '@/ui/RetryBlock.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'

export function StudioSection({ page }: { page: AiPageState }) {
  return (
    <section className="ai__studio" ref={page.studioRef} aria-labelledby="ai-studio-title">
      <div className="ai__studio-head">
        <h2 id="ai-studio-title">AI Камера</h2>
        <p className="ai__note">
          {page.active
            ? 'Подписка активна. Загрузите фото и опишите желаемый образ.'
            : 'Для генерации оформите подписку ниже.'}
        </p>
      </div>
      {page.subscription.isPending ? <StudioLoading /> : <StudioBody page={page} />}
    </section>
  )
}

function StudioLoading() {
  return (
    <div className="ai__panel" aria-busy="true">
      <Skeleton height={20} />
      <Skeleton height={20} width="70%" />
      <Skeleton height={320} />
    </div>
  )
}

function StudioBody({ page }: { page: AiPageState }) {
  const { subscription } = page
  const data = subscription.data
  return (
    <>
      {subscription.isError ? (
        <RetryBlock
          className="ai__panel"
          message={errorText(subscription.error)}
          onRetry={() => void subscription.refetch()}
        />
      ) : null}
      {data ? <SubscriptionStatus data={data} price={page.price} /> : null}
      {page.active ? <CameraChoice /> : null}
      {data && !data.active ? <SubscribeRow awaitingPayment={page.awaitingPayment} /> : null}
    </>
  )
}

function SubscribeRow({ awaitingPayment }: { awaitingPayment: boolean }) {
  return (
    <div className="ai__subscribe-row">
      <CheckoutButton returnedFromCheckout={awaitingPayment} />
    </div>
  )
}

function SubscriptionStatus({ data, price }: { data: AiSubscription; price: string | null }) {
  if (!data.active) {
    return (
      <p className="ai__badge" role="status">
        ● Без подписки
      </p>
    )
  }
  return (
    <>
      <p className="ai__badge ai__badge--ok" role="status">
        ● Подписка активна
      </p>
      <SubscriptionFacts data={data} price={price} />
    </>
  )
}

function SubscriptionFacts({ data, price }: { data: AiSubscription; price: string | null }) {
  const today = data.capacity_available
    ? `${quotaLeft(data.used_today, data.daily_quota)} из ${data.daily_quota}`
    : 'Лимит сервиса на сегодня исчерпан'
  return (
    <dl className="ai__facts">
      <dt>Доступ</dt>
      <dd>Есть</dd>
      {price ? <PriceFact price={price} currency={data.currency} /> : null}
      <dt>Осталось в этом месяце</dt>
      <dd>
        {quotaLeft(data.used_this_month, data.monthly_quota)} из{' '}
        {data.monthly_quota}
      </dd>
      <dt>Осталось сегодня</dt>
      <dd>{today}</dd>
    </dl>
  )
}

function PriceFact({ price, currency }: { price: string; currency: string | null | undefined }) {
  return (
    <>
      <dt>Цена</dt>
      <dd>{formatMoney(price, currency || null)}/мес</dd>
    </>
  )
}

function CameraChoice() {
  const navigate = useNavigate()
  return (
    <>
      <div className="ai__camera-panel">
        <p className="ai__camera-panel-lead">
          Откройте камеру: сделайте снимок, затем опишите желаемый образ и
          отправьте его AI.
        </p>
        <Button
          variant="primary"
          className="ai__cta-primary"
          onClick={() => navigate('/ai/camera')}
        >
          Открыть камеру
        </Button>
      </div>
      <details className="ai__upload">
        <summary>Или загрузить готовое фото</summary>
        <AiStudio />
      </details>
    </>
  )
}
