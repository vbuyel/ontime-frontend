import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { isApiError } from '@/api/http.ts'
import { personnelApi } from '@/api/personnel.ts'
import type { Personnel } from '@/api/types.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { useOrganization } from '@/features/common/useOrganization.ts'
import { DeleteMaster } from '@/features/manage/member/DeleteMaster.tsx'
import { ExceptionsSection } from '@/features/manage/member/ExceptionsSection.tsx'
import { InviteForm } from '@/features/manage/member/InviteForm.tsx'
import { MemberReviews } from '@/features/manage/member/MemberReviews.tsx'
import { ProfileForm } from '@/features/manage/member/ProfileForm.tsx'
import { ServicesForm } from '@/features/manage/member/ServicesForm.tsx'
import { WeekForm } from '@/features/manage/member/WeekForm.tsx'
import { teamListError } from '@/features/manage/teamForm.ts'
import { formatRating } from '@/features/storefront/format.ts'
import { PortfolioEditor } from '@/features/work/portfolio/PortfolioEditor.tsx'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { RetryBlock } from '@/ui/RetryBlock.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import './manage.css'
import '@/features/work/portfolio.css'

function isMissingMaster(error: unknown): boolean {
  return isApiError(error) && (error.status === 404 || error.status === 422)
}

function usePerson(id: string) {
  return useQuery({
    queryKey: ['personnel', id],
    enabled: id !== '',
    retry: false,
    queryFn: ({ signal }) => personnelApi.getById(id, { auth: true, signal }),
  })
}

type PersonQuery = ReturnType<typeof usePerson>

/** Unknown id, a master of another organization, or one the server no longer has. */
function isUnreachable(id: string, person: PersonQuery, organizationId: string): boolean {
  const foreign = person.isSuccess && organizationId !== '' && person.data.organization_id !== organizationId
  return id === '' || foreign || (person.isError && isMissingMaster(person.error))
}

export function TeamMemberPage() {
  const { id = '' } = useParams()
  const organizationId = useAuth().user?.organization_id ?? ''
  const person = usePerson(id)
  if (isUnreachable(id, person, organizationId)) return <MemberNotFound />
  return (
    <div className="manage">
      <PersonState person={person} />
    </div>
  )
}

function MemberNotFound() {
  return (
    <div className="manage">
      <h1>Мастер</h1>
      <EmptyState
        title="Мастер не найден"
        action={<Link className="button button--normal" to="/manage/team">К команде</Link>}
      />
    </div>
  )
}

function PersonState({ person }: { person: PersonQuery }) {
  if (person.isPending) {
    return (
      <div className="manage__list" aria-busy="true" aria-label="Загружаем">
        <Skeleton height={36} width="40%" />
        <Skeleton height={160} />
      </div>
    )
  }
  if (person.isError) return <PersonError person={person} />
  return <Member key={person.data.id} person={person.data} />
}

function PersonError({ person }: { person: PersonQuery }) {
  return (
    <div className="manage__list">
      <h1>Мастер</h1>
      <RetryBlock
        message={teamListError(person.error, 'Не удалось загрузить мастера')}
        onRetry={() => void person.refetch()}
      />
    </div>
  )
}

function useOrganizationZone(organizationId: string) {
  const organization = useOrganization(organizationId)
  return { timeZone: organization.data?.timezone, zoneReady: !organization.isPending }
}

function MemberHeader({ person }: { person: Personnel }) {
  return (
    <>
      <h1>{person.name}</h1>
      <p className="manage__note">{formatRating(person.rating_avg ?? 0, person.rating_count ?? 0)}</p>
      <Link className="text-link" to="/manage/team">
        Вся команда
      </Link>
    </>
  )
}

function Member({ person }: { person: Personnel }) {
  const { timeZone, zoneReady } = useOrganizationZone(person.organization_id)
  return (
    <>
      <MemberHeader person={person} />
      <ProfileForm person={person} />
      <ServicesForm person={person} />
      <WeekForm personnelId={person.id} />
      <ExceptionsSection personnelId={person.id} timeZone={timeZone} zoneReady={zoneReady} />
      <div className="manage__wide">
        <PortfolioEditor personnelId={person.id} organizationId={person.organization_id} headingLevel={2} />
      </div>
      <MemberReviews personnelId={person.id} timeZone={timeZone} />
      <InviteForm person={person} timeZone={timeZone} />
      <DeleteMaster person={person} />
    </>
  )
}
