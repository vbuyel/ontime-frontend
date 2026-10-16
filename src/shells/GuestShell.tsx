import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router'

function guestWidth(pathname: string): 'narrow' | 'register' | 'wide' {
  if (pathname.startsWith('/b/') || pathname === '/catalog' || pathname === '/') return 'wide'
  if (pathname.startsWith('/register')) return 'register'
  return 'narrow'
}

export function GuestShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const width = guestWidth(pathname)

  return (
    <div className={`guest guest--${width}`}>
      <a className="skip-link" href="#content">
        К содержанию
      </a>
      <main id="content" className="guest__main">
        <Link to="/" className="guest__mark brand-mark">
          On<b>Time</b>
        </Link>
        {width === 'wide' ? children : <div className="guest__panel">{children}</div>}
      </main>
    </div>
  )
}
