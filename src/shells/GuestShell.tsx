import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router'

function guestWidth(pathname: string): 'narrow' | 'wide' {
  return pathname.startsWith('/b/') ? 'wide' : 'narrow'
}

export function GuestShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const width = guestWidth(pathname)

  return (
    <div className={width === 'wide' ? 'guest guest--wide' : 'guest guest--narrow'}>
      <a className="skip-link" href="#content">
        К содержанию
      </a>
      <main id="content" className="guest__main">
        <Link to="/" className="guest__mark">
          OnTime
        </Link>
        {children}
      </main>
    </div>
  )
}
