import type { ReactNode } from 'react'
import { Link } from 'react-router'

type ListCardProps = {
  title?: ReactNode
  meta?: ReactNode
  children?: ReactNode
  to?: string
}

export function ListCard({ title, meta, children, to }: ListCardProps) {
  const body = (
    <>
      {title ? <span className="list-card__title">{title}</span> : null}
      {meta ? <span className="list-card__meta">{meta}</span> : null}
      {children}
    </>
  )

  if (to) {
    return (
      <Link to={to} className="list-card">
        {body}
      </Link>
    )
  }

  return <article className="list-card">{body}</article>
}
