import { ConnectSection } from '@/features/manage/billing/ConnectSection.tsx'
import { InvoicesSection } from '@/features/manage/billing/InvoicesSection.tsx'
import { SubscriptionSection } from '@/features/manage/billing/SubscriptionSection.tsx'
import { useBillingPage } from '@/features/manage/billing/useBillingPage.ts'
import './manage.css'

export function BillingPage() {
  const page = useBillingPage()
  return (
    <div className="manage">
      <h1>Подписка и выплаты</h1>
      <SubscriptionSection page={page} />
      <InvoicesSection page={page} />
      <ConnectSection page={page} />
    </div>
  )
}
