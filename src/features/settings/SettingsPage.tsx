import { useEffect, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'
import type { Role } from '@/api/types.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { can, type Permission } from '@/auth/roles.ts'
import { AuditPanel } from '@/features/settings/AuditPanel.tsx'
import { CalendarPanel } from '@/features/settings/CalendarPanel.tsx'
import { JournalPanel } from '@/features/settings/JournalPanel.tsx'
import { NotificationsPanel } from '@/features/settings/NotificationsPanel.tsx'
import { OrganizationPanel } from '@/features/settings/OrganizationPanel.tsx'
import { ProfilePanel } from '@/features/settings/ProfilePanel.tsx'
import { Tabs } from '@/ui/Tabs.tsx'
import './settings.css'

type SettingsTab = {
  id: string
  label: string
  /** Shown only to roles with this permission; everyone when absent. */
  needs?: Permission
  render: (role: Role) => ReactNode
}

const SETTINGS_TABS: readonly SettingsTab[] = [
  { id: 'profile', label: 'Профиль', render: () => <ProfilePanel /> },
  { id: 'notifications', label: 'Уведомления', render: (role) => <NotificationsPanel role={role} /> },
  { id: 'calendar', label: 'Календарь', needs: 'workForBusiness', render: (role) => <CalendarPanel role={role} /> },
  { id: 'organization', label: 'Организация', needs: 'manageOrganization', render: () => <OrganizationPanel /> },
  { id: 'journal', label: 'Журнал', needs: 'manageOrganization', render: () => <JournalPanel /> },
  { id: 'audit', label: 'Аудит', needs: 'manageOrganization', render: () => <AuditPanel /> },
]

function calendarPath(pathname: string): boolean {
  return pathname === '/settings/integrations' || pathname.startsWith('/settings/integrations/')
}

/** The calendar tab has its own address (/settings/integrations, the OAuth return target). */
function useSettingsTab() {
  const location = useLocation()
  const navigate = useNavigate()
  const onCalendar = calendarPath(location.pathname)
  const [tab, setTab] = useState(onCalendar ? 'calendar' : 'profile')
  useEffect(() => {
    if (onCalendar) setTab('calendar')
  }, [onCalendar])
  function selectTab(id: string) {
    setTab(id)
    if (id === 'calendar' && !onCalendar) navigate('/settings/integrations', { replace: true })
    if (id !== 'calendar' && onCalendar) navigate('/settings', { replace: true })
  }
  return { tab, selectTab }
}

export function SettingsPage() {
  const user = useAuth().user
  const { tab, selectTab } = useSettingsTab()
  if (!user) return null
  const tabs = SETTINGS_TABS.filter((item) => !item.needs || can(user.role, item.needs)).map((item) => ({
    id: item.id,
    label: item.label,
    content: item.render(user.role),
  }))
  const selected = tabs.some((item) => item.id === tab) ? tab : 'profile'
  return (
    <div className="settings">
      <h1>Настройки</h1>
      <Tabs label="Настройки" tabs={tabs} value={selected} onValueChange={selectTab} />
    </div>
  )
}
