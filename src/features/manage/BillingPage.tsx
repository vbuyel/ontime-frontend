import { ConnectSection } from '@/features/manage/billing/ConnectSection.tsx'
import { InvoicesSection } from '@/features/manage/billing/InvoicesSection.tsx'
import { PlanSection } from '@/features/manage/billing/PlanSection.tsx'
import { SubscriptionSection } from '@/features/manage/billing/SubscriptionSection.tsx'
import { useBillingPage } from '@/features/manage/billing/useBillingPage.ts'
import './manage.css'
import './billing.css'

export function BillingPage() {
  const page = useBillingPage()
  return (
    <div className="manage billing">
      <header className="billing__hd">
        <h1>Подписка и выплаты</h1>
        <p>Фиксированная ежемесячная плата: база за администратора и столько мастеров и услуг, сколько выбрано в тарифе.</p>
      </header>
      <div className="billing__band">
        <div className="billing__grid">
          <SubscriptionSection page={page} />
          <PlanSection page={page} />
        </div>
        <InvoicesSection page={page} />
        <ConnectSection page={page} />
      </div>
    </div>
  )
}
