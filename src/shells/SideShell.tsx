import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { NavList } from '@/shells/NavList.tsx'
import { SideAside } from '@/shells/SideAside.tsx'
import { navItemIsActive, type NavItem } from '@/shells/nav.ts'
import { Button } from '@/ui/Button.tsx'

type SideShellProps = {
  items: readonly NavItem[]
  moreItems?: readonly NavItem[]
  navLabel: string
  homeTo: string
  personName?: string
  logoutPending?: boolean
  onLogout: () => void
  children: ReactNode
}

export function SideShell({
  items,
  moreItems = [],
  navLabel,
  homeTo,
  personName,
  logoutPending = false,
  onLogout,
  children,
}: SideShellProps) {
  const location = useLocation()
  const drawerId = useId()
  const [open, setOpen] = useState(false)
  const moreRef = useRef<HTMLButtonElement>(null)
  const firstLinkRef = useRef<HTMLAnchorElement>(null)
  const shouldFocusMenu = useRef(false)

  useEffect(() => {
    setOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (!open || !shouldFocusMenu.current) return
    shouldFocusMenu.current = false
    firstLinkRef.current?.focus()
  }, [open])

  useEffect(() => {
    if (!open) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      setOpen(false)
      moreRef.current?.focus()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  function toggleMenu() {
    setOpen((current) => {
      const next = !current
      shouldFocusMenu.current = next
      if (!next) moreRef.current?.focus()
      return next
    })
  }

  return (
    <div className="side-shell">
      <a className="skip-link" href="#content">
        К содержанию
      </a>
      <header className="side-header">
        <div className="side-header__start">
          <Button
            ref={moreRef}
            variant="normal"
            className="side-header__more"
            aria-expanded={open}
            aria-controls={drawerId}
            onClick={toggleMenu}
          >
            Ещё
          </Button>
          <Link to={homeTo} className="side-header__brand brand-mark">
            On<b>Time</b>
          </Link>
        </div>
        <div className="side-header__end">
          {personName ? <p className="side-header__name">{personName}</p> : null}
          <Button variant="quiet" onClick={onLogout} disabled={logoutPending}>
            {logoutPending ? 'Выходим…' : 'Выйти'}
          </Button>
        </div>
      </header>
      <nav id={drawerId} className="side-drawer" hidden={!open} aria-label={navLabel}>
        <NavList items={[...items, ...moreItems]} firstRef={firstLinkRef} />
      </nav>
      <div className="side-frame">
        <nav className="side-nav" aria-label={navLabel}>
          <NavList items={items} />
          {moreItems.length > 0 ? <MoreGroup items={moreItems} /> : null}
        </nav>
        <main id="content" className="side-main">
          <div className="side-content">
            {children}
          </div>
        </main>
        <SideAside />
      </div>
    </div>
  )
}

function MoreGroup({ items }: { items: readonly NavItem[] }) {
  const location = useLocation()
  const panelId = useId()
  const activeInside = items.some((item) => navItemIsActive(location.pathname, item))
  const [open, setOpen] = useState(activeInside)

  useEffect(() => {
    if (activeInside) setOpen(true)
  }, [activeInside])

  return (
    <div className="side-nav__group">
      <button
        type="button"
        className="nav-link side-nav__more"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        Ещё
      </button>
      <div id={panelId} className="side-nav__more-list" hidden={!open}>
        <NavList items={items} />
      </div>
    </div>
  )
}
