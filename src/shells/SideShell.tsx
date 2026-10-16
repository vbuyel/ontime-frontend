import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react'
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

export function SideShell({ items, moreItems = [], navLabel, children, ...header }: SideShellProps) {
  const drawer = useDrawer()
  return (
    <div className="side-shell">
      <a className="skip-link" href="#content">
        К содержанию
      </a>
      <SideHeader drawer={drawer} {...header} />
      <nav id={drawer.id} className="side-drawer" hidden={!drawer.open} aria-label={navLabel}>
        <NavList items={[...items, ...moreItems]} firstRef={drawer.firstLinkRef} />
      </nav>
      <SideFrame items={items} moreItems={moreItems} navLabel={navLabel}>
        {children}
      </SideFrame>
    </div>
  )
}

type Drawer = ReturnType<typeof useDrawer>

/** The small-screen drawer: closes on navigation and Escape, focuses its first link on open. */
function useDrawer() {
  const location = useLocation()
  const id = useId()
  const [open, setOpen] = useState(false)
  const moreRef = useRef<HTMLButtonElement>(null)
  const firstLinkRef = useRef<HTMLAnchorElement>(null)
  const shouldFocusMenu = useRef(false)
  useEffect(() => setOpen(false), [location.pathname])
  useFocusFirstLink(open, shouldFocusMenu, firstLinkRef)
  useCloseOnEscape(open, setOpen, moreRef)
  function toggle() {
    setOpen((current) => {
      const next = !current
      shouldFocusMenu.current = next
      if (!next) moreRef.current?.focus()
      return next
    })
  }
  return { id, open, toggle, moreRef, firstLinkRef }
}

function useFocusFirstLink(
  open: boolean,
  shouldFocus: RefObject<boolean>,
  firstLinkRef: RefObject<HTMLAnchorElement | null>,
) {
  useEffect(() => {
    if (!open || !shouldFocus.current) return
    shouldFocus.current = false
    firstLinkRef.current?.focus()
  }, [open, shouldFocus, firstLinkRef])
}

function useCloseOnEscape(
  open: boolean,
  setOpen: (open: boolean) => void,
  returnFocusRef: RefObject<HTMLButtonElement | null>,
) {
  useEffect(() => {
    if (!open) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      setOpen(false)
      returnFocusRef.current?.focus()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, setOpen, returnFocusRef])
}

type SideHeaderProps = {
  drawer: Drawer
  homeTo: string
  personName?: string
  logoutPending?: boolean
  onLogout: () => void
}

function SideHeader({ drawer, homeTo, personName, logoutPending = false, onLogout }: SideHeaderProps) {
  return (
    <header className="side-header">
      <div className="side-header__start">
        <DrawerToggle drawer={drawer} />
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
  )
}

function DrawerToggle({ drawer }: { drawer: Drawer }) {
  return (
    <Button
      ref={drawer.moreRef}
      variant="normal"
      className="side-header__more"
      aria-expanded={drawer.open}
      aria-controls={drawer.id}
      onClick={drawer.toggle}
    >
      Ещё
    </Button>
  )
}

type SideFrameProps = {
  items: readonly NavItem[]
  moreItems: readonly NavItem[]
  navLabel: string
  children: ReactNode
}

function SideFrame({ items, moreItems, navLabel, children }: SideFrameProps) {
  return (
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
  )
}

/** Opens by itself while one of its pages is the current one. */
function useMoreGroupOpen(items: readonly NavItem[]): [boolean, () => void] {
  const location = useLocation()
  const activeInside = items.some((item) => navItemIsActive(location.pathname, item))
  const [open, setOpen] = useState(activeInside)
  useEffect(() => {
    if (activeInside) setOpen(true)
  }, [activeInside])
  return [open, () => setOpen((value) => !value)]
}

function MoreGroup({ items }: { items: readonly NavItem[] }) {
  const panelId = useId()
  const [open, toggle] = useMoreGroupOpen(items)
  return (
    <div className="side-nav__group">
      <button
        type="button"
        className="nav-link side-nav__more"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggle}
      >
        Ещё
      </button>
      <div id={panelId} className="side-nav__more-list" hidden={!open}>
        <NavList items={items} />
      </div>
    </div>
  )
}
