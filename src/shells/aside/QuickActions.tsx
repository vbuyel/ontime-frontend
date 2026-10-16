import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { Role } from '@/api/types.ts'
import { can } from '@/auth/roles.ts'
import { CalendarIcon, ImageIcon, ListIcon, TeamIcon } from '@/shells/aside/icons.tsx'

type QuickAction = { to: string; label: string; icon: ReactNode }

const OWNER_ACTIONS: readonly QuickAction[] = [
  { to: '/manage/schedule', label: 'Календарь расписания', icon: <CalendarIcon /> },
  { to: '/manage/services', label: 'Услуги и цены', icon: <ListIcon /> },
  { to: '/manage/team', label: 'Команда мастеров', icon: <TeamIcon /> },
]

const MASTER_ACTIONS: readonly QuickAction[] = [
  { to: '/work', label: 'Сегодняшние визиты', icon: <CalendarIcon /> },
  { to: '/work/portfolio', label: 'Портфолио работ', icon: <ImageIcon /> },
]

function actionsFor(role: Role | undefined): readonly QuickAction[] {
  return can(role, 'manageOrganization') ? OWNER_ACTIONS : MASTER_ACTIONS
}

export function QuickActions({ role }: { role: Role | undefined }) {
  return (
    <section className="side-aside__section" aria-label="Быстрые действия">
      <div className="side-aside__section-header">
        <span className="side-aside__section-title">Быстрые действия</span>
      </div>
      <div className="side-aside__actions">
        <BookClientLink />
        {actionsFor(role).map((action) => (
          <Link key={action.to} to={action.to} className="side-aside__action-btn">
            {action.icon}
            <span>{action.label}</span>
          </Link>
        ))}
      </div>
    </section>
  )
}

function BookClientLink() {
  return (
    <Link to="/book" className="side-aside__action-btn side-aside__action-btn--primary">
      <span className="side-aside__action-plus" aria-hidden="true">+</span>
      <span>Записать клиента</span>
    </Link>
  )
}
