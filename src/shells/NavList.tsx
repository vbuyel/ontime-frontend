import type { Ref } from 'react'
import { Link, useLocation } from 'react-router'
import { navItemIsActive, type NavItem } from '@/shells/nav.ts'

type NavListProps = {
  items: readonly NavItem[]
  linkClassName?: string
  firstRef?: Ref<HTMLAnchorElement>
}

export function NavList({ items, linkClassName = 'nav-link', firstRef }: NavListProps) {
  const { pathname } = useLocation()

  return (
    <>
      {items.map((item, index) => (
        <Link
          key={item.to}
          to={item.to}
          className={linkClassName}
          aria-current={navItemIsActive(pathname, item) ? 'page' : undefined}
          ref={index === 0 ? firstRef : undefined}
        >
          {item.label}
        </Link>
      ))}
    </>
  )
}
