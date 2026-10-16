import { useAuth } from '@/auth/AuthProvider.tsx'
import { can } from '@/auth/roles.ts'
import { NamePanel } from '@/features/settings/NamePanel.tsx'
import {
  AccountForm,
  AccountSection,
  SessionSection,
  useDeleteAccount,
} from '@/features/settings/profile/AccountPanels.tsx'
import type { User } from '@/api/types.ts'

export function ProfilePanel() {
  const user = useAuth().user
  return user ? <Profile user={user} /> : null
}

function Profile({ user }: { user: User }) {
  const auth = useAuth()
  const deletion = useDeleteAccount(user)
  const busy = deletion.action.pending || auth.logoutPending
  return (
    <div className="settings__panel">
      {can(user.role, 'shopAsClient') ? <NamePanel /> : null}
      <AccountForm user={user} busy={busy} />
      <SessionSection busy={busy} />
      <AccountSection user={user} deletion={deletion} busy={busy} />
    </div>
  )
}
