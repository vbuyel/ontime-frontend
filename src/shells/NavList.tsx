import type { Ref } from 'react'
import { NavLink } from 'react-router'
import type { NavItem } from '@/shells/nav.ts'

type NavListProps = {
  items: readonly NavItem[]
  linkClassName?: string
  firstRef?: Ref<HTMLAnchorElement>
}

export function NavList({ items, linkClassName = 'nav-link', firstRef }: NavListProps) {
  return (
    <>
      {items.map((item, index) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end ?? false}
          state={{ shell: item.shell }}
          className={linkClassName}
          ref={index === 0 ? firstRef : undefined}
        >
          {item.label}
        </NavLink>
      ))}
    </>
  )
}
