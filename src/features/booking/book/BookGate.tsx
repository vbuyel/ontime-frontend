import type { ReactNode } from 'react'
import { Navigate } from 'react-router'
import { isApiError } from '@/api/http.ts'
import type { User } from '@/api/types.ts'
import { can } from '@/auth/roles.ts'
import { Failure, Loading, Unavailable } from '@/features/booking/book/frame.tsx'
import type { BookSources } from '@/features/booking/book/sources.ts'
import type { BookQuery } from '@/features/booking/query.ts'
import { errorText } from '@/features/booking/steps.tsx'

function isMissing(error: unknown): boolean {
  return isApiError(error) && (error.status === 404 || error.status === 422)
}

type GateInput = {
  user: User
  query: BookQuery
  sources: BookSources
  /** A Stripe return is still being resolved. */
  resolvingReturn: boolean
}

/** The salon itself: chosen, reachable, loaded, with a known time zone. */
function organizationGate({ user, query, sources, resolvingReturn }: GateInput): ReactNode {
  const { organization } = sources
  if (can(user.role, 'shopAsClient') && query.org === '') return <Navigate to="/catalog" replace />
  if (sources.orgMismatch || sources.orgId === '') return <Unavailable title="Эта организация вам недоступна" />
  if (organization.isLoading || (resolvingReturn && !organization.isError)) {
    return <Loading bars={[{ height: 36, width: '40%' }, 72]} />
  }
  if (organization.isError && isMissing(organization.error)) {
    return <Unavailable title="Организация не найдена" note="Проверьте ссылку организации." />
  }
  if (organization.isError) {
    return <Failure text={errorText(organization.error)} onRetry={() => void organization.refetch()} />
  }
  if (!sources.today || !sources.timeZone) return <Unavailable title="Часовой пояс организации неизвестен" />
  return null
}

/** The account must be a client, or a master linked to a master of this salon. */
function accountGate({ user, sources }: GateInput): ReactNode {
  if (can(user.role, 'shopAsClient') && !user.customer_id) {
    return <Unavailable title="Запись недоступна" note="У аккаунта нет профиля клиента." />
  }
  if (!can(user.role, 'actForOwnMasterOnly')) return null
  if (!user.personnel_id) {
    const note = 'К аккаунту не привязан мастер, поэтому записать клиента нельзя.'
    return <Unavailable title="Запись недоступна" note={note} />
  }
  return ownMasterGate(sources)
}

function ownMasterGate(sources: BookSources): ReactNode {
  const personnel = sources.requested.personnel
  if (personnel.isLoading) return <Loading bars={[72]} />
  if (!personnel.isError && sources.choices.staffPerson) return null
  if (personnel.isError && !isMissing(personnel.error)) {
    return <Failure text={errorText(personnel.error)} onRetry={() => void personnel.refetch()} />
  }
  return <Unavailable title="Мастер не найден" note="К аккаунту не привязан мастер этой организации." />
}

/** The screen that replaces the wizard while booking is impossible or still loading; null when open. */
export function bookGate(input: GateInput): ReactNode {
  return organizationGate(input) ?? accountGate(input)
}
