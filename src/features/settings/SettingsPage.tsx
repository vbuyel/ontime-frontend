import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { AuditPanel } from '@/features/settings/AuditPanel.tsx'
import { CalendarPanel } from '@/features/settings/CalendarPanel.tsx'
import { JournalPanel } from '@/features/settings/JournalPanel.tsx'
import { NotificationsPanel } from '@/features/settings/NotificationsPanel.tsx'
import { OrganizationPanel } from '@/features/settings/OrganizationPanel.tsx'
import { ProfilePanel } from '@/features/settings/ProfilePanel.tsx'
import { Tabs } from '@/ui/Tabs.tsx'
import './settings.css'

function calendarPath(pathname: string): boolean {
  return pathname === '/settings/integrations' || pathname.startsWith('/settings/integrations/')
}

export function SettingsPage() {
  const auth = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const user = auth.user
  const onCalendar = calendarPath(location.pathname)
  const [tab, setTab] = useState(onCalendar ? 'calendar' : 'profile')

  useEffect(() => {
    if (onCalendar) setTab('calendar')
  }, [onCalendar])

  if (!user) return null

  const tabs = [{ id: 'profile', label: 'Профиль', content: <ProfilePanel /> }]
  if (user.role === 'customer') {
    tabs.push({ id: 'notifications', label: 'Уведомления', content: <NotificationsPanel /> })
  }
  if (user.role === 'staff' || user.role === 'admin') {
    tabs.push({ id: 'calendar', label: 'Календарь', content: <CalendarPanel role={user.role} /> })
  }
  if (user.role === 'admin') {
    tabs.push(
      { id: 'organization', label: 'Организация', content: <OrganizationPanel /> },
      { id: 'journal', label: 'Журнал', content: <JournalPanel /> },
      { id: 'audit', label: 'Аудит', content: <AuditPanel /> },
    )
  }

  const selected = tabs.some((item) => item.id === tab) ? tab : 'profile'

  function selectTab(id: string) {
    setTab(id)
    if (id === 'calendar') {
      if (!onCalendar) navigate('/settings/integrations', { replace: true })
      return
    }
    if (onCalendar) navigate('/settings', { replace: true })
  }

  return (
    <div className="settings">
      <h1>Настройки</h1>
      <Tabs label="Настройки" tabs={tabs} value={selected} onValueChange={selectTab} />
    </div>
  )
}
