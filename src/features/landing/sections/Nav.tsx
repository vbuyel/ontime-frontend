import { useRef } from 'react'
import { Link } from 'react-router'
import { copy } from '@/features/landing/copy.ts'

const SECTION_LINKS = [
  { href: '#flow', label: copy.n1 },
  { href: '#feat', label: copy.n2 },
  { href: '#price', label: copy.n3 },
  { href: '#team', label: copy.n4 },
]

function Logo() {
  return (
    <div className="landing-logo">
      On<b>Time</b>
    </div>
  )
}

function MenuLinks({ onPick }: { onPick: () => void }) {
  return (
    <div className="landing-menu-panel">
      {SECTION_LINKS.map(({ href, label }) => (
        <a key={href} href={href} onClick={onPick}>
          {label}
        </a>
      ))}
      <Link to="/catalog" onClick={onPick}>
        {copy.catalog}
      </Link>
      <Link to="/login" onClick={onPick}>
        {copy.login}
      </Link>
    </div>
  )
}

function MobileMenu() {
  const menuRef = useRef<HTMLDetailsElement>(null)
  const closeMenu = () => {
    if (menuRef.current) menuRef.current.open = false
  }
  return (
    <details className="landing-mobile-menu" ref={menuRef}>
      <summary aria-label={copy.menu}>
        <span className="landing-menu-icon" aria-hidden="true" />
      </summary>
      <MenuLinks onPick={closeMenu} />
    </details>
  )
}

export function Nav() {
  return (
    <nav className="landing-nav">
      <div className="landing-w">
        <Logo />
        {SECTION_LINKS.map(({ href, label }) => (
          <a key={href} className="l" href={href}>
            {label}
          </a>
        ))}
        <div className="sp" />
        <Link className="landing-btn landing-btn--k" to="/register/business">
          {copy.cta}
        </Link>
        <MobileMenu />
      </div>
    </nav>
  )
}
