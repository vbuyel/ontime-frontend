import type { ReactNode } from 'react'
import { clientNav } from '@/shells/nav.ts'
import { NavList } from '@/shells/NavList.tsx'
import { Button } from '@/ui/Button.tsx'

type ClientShellProps = {
  salonName?: string
  email?: string
  logoutPending?: boolean
  onLogout?: () => void
  children: ReactNode
}

export function ClientShell({ salonName, email, logoutPending = false, onLogout, children }: ClientShellProps) {
  return (
    <div className="client-shell">
      <a className="skip-link" href="#content">
        К содержанию
      </a>
      <ClientHeader salonName={salonName} email={email} logoutPending={logoutPending} onLogout={onLogout} />
      <main id="content" className="client-main">
        {children}
      </main>
      <nav className="client-nav client-nav--bottom" aria-label="Разделы">
        <NavList items={clientNav} linkClassName="client-tab" />
      </nav>
    </div>
  )
}

type ClientHeaderProps = Omit<ClientShellProps, 'children' | 'logoutPending'> & { logoutPending: boolean }

function ClientHeader({ salonName, email, logoutPending, onLogout }: ClientHeaderProps) {
  return (
    <header className="client-header">
      <ClientBrand salonName={salonName} />
      {email ? <p className="client-header__email">{email}</p> : null}
      <nav className="client-nav client-nav--bar" aria-label="Разделы">
        <NavList items={clientNav} linkClassName="client-tab" />
      </nav>
      {onLogout ? (
        <Button variant="quiet" className="client-header__logout" onClick={onLogout} disabled={logoutPending}>
          {logoutPending ? 'Выходим…' : 'Выйти'}
        </Button>
      ) : null}
    </header>
  )
}

function ClientBrand({ salonName }: { salonName?: string }) {
  return (
    <p className={`client-header__brand${salonName ? '' : ' brand-mark'}`}>
      {salonName ?? (
        <>
          On<b>Time</b>
        </>
      )}
    </p>
  )
}
