import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { getDashboard } from '@/api/analytics.ts'
import { getOrganization } from '@/api/organizations.ts'
import type { DashboardStats } from '@/api/types.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { occupancyLabel } from '@/features/manage/model.ts'
import { formatMoney } from '@/features/visits/format.ts'
import { Skeleton } from '@/ui/Skeleton.tsx'

export function SideAside() {
  const auth = useAuth()
  const user = auth.user
  const organizationId = user?.organization_id ?? ''
  const role = user?.role
  const [copied, setCopied] = useState(false)
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('ontime_side_rail_collapsed') === 'true'
    } catch {
      return false
    }
  })

  const organization = useQuery({
    queryKey: ['organization', organizationId],
    enabled: Boolean(organizationId),
    retry: false,
    staleTime: 60_000,
    queryFn: ({ signal }) => getOrganization(organizationId, { signal }),
  })

  const dashboard = useQuery({
    queryKey: ['analytics', 'dashboard'],
    enabled: role === 'admin' && Boolean(organizationId),
    retry: false,
    staleTime: 30_000,
    queryFn: ({ signal }) => getDashboard({ auth: true, signal }),
  })

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev
      try {
        localStorage.setItem('ontime_side_rail_collapsed', String(next))
      } catch {
        // ignore
      }
      return next
    })
  }

  const storefrontPath = organizationId ? `/b/${organizationId}` : ''
  const fullStorefrontUrl = organizationId
    ? `${window.location.origin}/b/${organizationId}`
    : ''

  function copyLink() {
    if (!fullStorefrontUrl) return
    void navigator.clipboard.writeText(fullStorefrontUrl).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  if (collapsed) {
    return (
      <aside className="side-aside side-aside--collapsed" aria-label="Быстрый доступ">
        <button
          type="button"
          className="side-aside__expand-btn"
          onClick={toggleCollapsed}
          title="Развернуть боковую панель"
          aria-label="Развернуть боковую панель"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>
      </aside>
    )
  }

  return (
    <aside className="side-aside" aria-label="Быстрая сводка и действия">
      <div className="side-aside__top">
        <span className="side-aside__top-title">Быстрый доступ</span>
        <button
          type="button"
          className="side-aside__collapse-btn"
          onClick={toggleCollapsed}
          title="Свернуть панель"
          aria-label="Свернуть панель"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </button>
      </div>

      {/* 1. Блок онлайн-записи (Витрина) */}
      {organizationId ? (
        <section className="side-aside__card" aria-label="Ссылка для онлайн-записи">
          <div className="side-aside__card-header">
            <div className="side-aside__card-heading">
              <span className="side-aside__pulse" aria-hidden="true" />
              <span className="side-aside__card-title">Онлайн-запись</span>
            </div>
            <span className="side-aside__badge">Активна</span>
          </div>

          <p className="side-aside__org-name">
            {organization.data?.name || 'Витрина организации'}
          </p>

          <div className="side-aside__link-row">
            <code className="side-aside__url-display" title={fullStorefrontUrl}>
              /b/{organizationId.slice(0, 8)}…
            </code>
            <button
              type="button"
              className={`side-aside__copy-btn ${copied ? 'side-aside__copy-btn--copied' : ''}`}
              onClick={copyLink}
              title={copied ? 'Скопировано!' : 'Скопировать прямую ссылку'}
            >
              {copied ? (
                <>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  <span>Скопировано</span>
                </>
              ) : (
                <>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                  </svg>
                  <span>Копировать</span>
                </>
              )}
            </button>
          </div>

          <a
            href={storefrontPath}
            target="_blank"
            rel="noreferrer"
            className="side-aside__open-link"
          >
            <span>Открыть витрину</span>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
              <polyline points="15 3 21 3 21 9" />
              <line x1="10" y1="14" x2="21" y2="3" />
            </svg>
          </a>
        </section>
      ) : null}

      {/* 2. Мини-сводка дня */}
      {role === 'admin' ? (
        <section className="side-aside__section" aria-label="Сводка показателей">
          <div className="side-aside__section-header">
            <span className="side-aside__section-title">Сводка за день</span>
            <Link to="/manage/analytics" className="side-aside__section-link">
              Аналитика
            </Link>
          </div>

          {dashboard.isPending ? (
            <div className="side-aside__stats-grid" aria-busy="true">
              <Skeleton height={56} />
              <Skeleton height={56} />
              <Skeleton height={56} />
              <Skeleton height={56} />
            </div>
          ) : dashboard.data && isStatsValid(dashboard.data) ? (
            <div className="side-aside__stats-grid">
              <article className="side-aside__stat">
                <span className="side-aside__stat-value">{dashboard.data.today_bookings}</span>
                <span className="side-aside__stat-label">Записи сегодня</span>
              </article>
              <article className="side-aside__stat">
                <span className="side-aside__stat-value">
                  {formatMoney(String(dashboard.data.monthly_revenue), dashboard.data.currency?.trim() || null)}
                </span>
                <span className="side-aside__stat-label">Выручка месяца</span>
              </article>
              <article className="side-aside__stat">
                <span className="side-aside__stat-value">{dashboard.data.new_customers}</span>
                <span className="side-aside__stat-label">Новые клиенты</span>
              </article>
              <article className="side-aside__stat">
                <span className="side-aside__stat-value">{occupancyLabel(dashboard.data.occupancy_rate)}</span>
                <span className="side-aside__stat-label">Загрузка</span>
              </article>
            </div>
          ) : (
            <div className="side-aside__stats-grid">
              <article className="side-aside__stat">
                <span className="side-aside__stat-value">0</span>
                <span className="side-aside__stat-label">Записи сегодня</span>
              </article>
              <article className="side-aside__stat">
                <span className="side-aside__stat-value">0 BYN</span>
                <span className="side-aside__stat-label">Выручка месяца</span>
              </article>
            </div>
          )}
        </section>
      ) : null}

      {/* 3. Быстрые действия */}
      <section className="side-aside__section" aria-label="Быстрые действия">
        <div className="side-aside__section-header">
          <span className="side-aside__section-title">Быстрые действия</span>
        </div>
        <div className="side-aside__actions">
          <Link to="/book" className="side-aside__action-btn side-aside__action-btn--primary">
            <span className="side-aside__action-plus" aria-hidden="true">+</span>
            <span>Записать клиента</span>
          </Link>
          <Link
            to={role === 'admin' ? '/manage/schedule' : '/work'}
            className="side-aside__action-btn"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
            <span>{role === 'admin' ? 'Календарь расписания' : 'Сегодняшние визиты'}</span>
          </Link>
          {role === 'admin' ? (
            <>
              <Link to="/manage/services" className="side-aside__action-btn">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="8" y1="6" x2="21" y2="6" />
                  <line x1="8" y1="12" x2="21" y2="12" />
                  <line x1="8" y1="18" x2="21" y2="18" />
                  <line x1="3" y1="6" x2="3.01" y2="6" />
                  <line x1="3" y1="12" x2="3.01" y2="12" />
                  <line x1="3" y1="18" x2="3.01" y2="18" />
                </svg>
                <span>Услуги и цены</span>
              </Link>
              <Link to="/manage/team" className="side-aside__action-btn">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
                <span>Команда мастеров</span>
              </Link>
            </>
          ) : (
            <Link to="/work/portfolio" className="side-aside__action-btn">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <polyline points="21 15 16 10 5 21" />
              </svg>
              <span>Портфолио работ</span>
            </Link>
          )}
        </div>
      </section>
    </aside>
  )
}

function isStatsValid(stats: DashboardStats): boolean {
  return (
    typeof stats.today_bookings === 'number' &&
    typeof stats.new_customers === 'number' &&
    typeof stats.occupancy_rate === 'number' &&
    (typeof stats.monthly_revenue === 'string' || typeof stats.monthly_revenue === 'number')
  )
}
