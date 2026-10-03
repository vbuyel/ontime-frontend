import type { ReactNode } from 'react'
import { clientNav } from '@/shells/nav.ts'
import { NavList } from '@/shells/NavList.tsx'

type ClientShellProps = {
  salonName?: string
  children: ReactNode
}

export function ClientShell({ salonName, children }: ClientShellProps) {
  return (
    <div className="client-shell">
      <a className="skip-link" href="#content">
        К содержанию
      </a>
      <header className="client-header">
        <p className="client-header__brand">{salonName ?? 'OnTime'}</p>
        <nav className="client-nav client-nav--bar" aria-label="Разделы">
          <NavList items={clientNav} linkClassName="client-tab" />
        </nav>
      </header>
      <main id="content" className="client-main">
        {children}
      </main>
      <nav className="client-nav client-nav--bottom" aria-label="Разделы">
        <NavList items={clientNav} linkClassName="client-tab" />
      </nav>
    </div>
  )
}
