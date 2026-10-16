import { useAuth } from '@/auth/AuthProvider.tsx'
import { can } from '@/auth/roles.ts'
import { DaySummary } from '@/shells/aside/DaySummary.tsx'
import { ChevronLeftIcon, ChevronRightIcon } from '@/shells/aside/icons.tsx'
import { QuickActions } from '@/shells/aside/QuickActions.tsx'
import { StorefrontCard } from '@/shells/aside/StorefrontCard.tsx'
import { useCollapsedRail } from '@/shells/aside/useAsideState.ts'

export function SideAside() {
  const user = useAuth().user
  const organizationId = user?.organization_id ?? ''
  const role = user?.role
  const [collapsed, toggleCollapsed] = useCollapsedRail()
  if (collapsed) return <CollapsedAside onExpand={toggleCollapsed} />
  return (
    <aside className="side-aside" aria-label="Быстрая сводка и действия">
      <AsideTop onCollapse={toggleCollapsed} />
      {organizationId ? <StorefrontCard organizationId={organizationId} /> : null}
      {can(role, 'manageOrganization') ? <DaySummary enabled={Boolean(organizationId)} /> : null}
      <QuickActions role={role} />
    </aside>
  )
}

function CollapsedAside({ onExpand }: { onExpand: () => void }) {
  return (
    <aside className="side-aside side-aside--collapsed" aria-label="Быстрый доступ">
      <button
        type="button"
        className="side-aside__expand-btn"
        onClick={onExpand}
        title="Развернуть боковую панель"
        aria-label="Развернуть боковую панель"
      >
        <ChevronLeftIcon />
      </button>
    </aside>
  )
}

function AsideTop({ onCollapse }: { onCollapse: () => void }) {
  return (
    <div className="side-aside__top">
      <span className="side-aside__top-title">Быстрый доступ</span>
      <button
        type="button"
        className="side-aside__collapse-btn"
        onClick={onCollapse}
        title="Свернуть панель"
        aria-label="Свернуть панель"
      >
        <ChevronRightIcon />
      </button>
    </div>
  )
}
