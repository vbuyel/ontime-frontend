import { Link } from 'react-router'
import { BillingNotices } from '@/features/manage/overview/BillingNotices.tsx'
import { CatalogLinks } from '@/features/manage/overview/CatalogLinks.tsx'
import { DashboardNumbers } from '@/features/manage/overview/DashboardNumbers.tsx'
import { useOverview } from '@/features/manage/overview/useOverview.ts'
import './manage.css'

export function OverviewPage() {
  const overview = useOverview()
  return (
    <div className="manage">
      <h1>Обзор</h1>
      <BillingNotices overview={overview} />
      <DashboardNumbers overview={overview} />
      <CatalogLinks overview={overview} />
      <div className="manage__actions">
        <Link className="button button--normal" to="/manage/schedule">
          К расписанию
        </Link>
        <Link className="button button--primary" to="/book">
          Новая запись
        </Link>
      </div>
    </div>
  )
}
