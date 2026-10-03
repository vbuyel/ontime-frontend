import { Outlet, useLocation } from 'react-router'
import { ClientShell } from '@/shells/ClientShell.tsx'
import { GuestShell } from '@/shells/GuestShell.tsx'
import { SideShell } from '@/shells/SideShell.tsx'
import { adminMoreNav, adminNav, staffNav } from '@/shells/nav.ts'
import { shellForPath } from '@/shells/shellForPath.ts'

export function Shell() {
  const location = useLocation()
  const kind = shellForPath(location.pathname, location.state)

  if (kind === 'client') {
    return (
      <ClientShell>
        <Outlet />
      </ClientShell>
    )
  }

  if (kind === 'staff') {
    return (
      <SideShell items={staffNav} navLabel="Разделы мастера" homeTo="/work">
        <Outlet />
      </SideShell>
    )
  }

  if (kind === 'admin') {
    return (
      <SideShell items={adminNav} moreItems={adminMoreNav} navLabel="Разделы салона" homeTo="/manage">
        <Outlet />
      </SideShell>
    )
  }

  return (
    <GuestShell>
      <Outlet />
    </GuestShell>
  )
}
