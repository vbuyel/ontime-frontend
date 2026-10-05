import { useAuth } from '@/auth/AuthProvider.tsx'
import { NotificationsPanel } from '@/features/settings/NotificationsPanel.tsx'
import { ProfilePanel } from '@/features/settings/ProfilePanel.tsx'
import { Tabs } from '@/ui/Tabs.tsx'
import './settings.css'

export function SettingsPage() {
  const auth = useAuth()
  const user = auth.user
  if (!user) return null

  const tabs = [{ id: 'profile', label: 'Профиль', content: <ProfilePanel /> }]
  if (user.role === 'customer') {
    tabs.push({ id: 'notifications', label: 'Уведомления', content: <NotificationsPanel /> })
  }

  return (
    <div className="settings">
      <h1>Настройки</h1>
      <Tabs label="Настройки" tabs={tabs} />
    </div>
  )
}
