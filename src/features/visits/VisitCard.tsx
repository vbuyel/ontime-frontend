import type { Booking, Role } from '@/api/types.ts'
import { CancelFacts, HoldFacts, MoneyFacts, WhoFacts, zoneOf } from '@/features/visits/card/facts.tsx'
import { ClientFacts, Fact } from '@/features/visits/card/parts.tsx'
import { StatusBadge, type VisitFacts } from '@/features/visits/FactLines.tsx'
import { surfacedError, useVisitFacts } from '@/features/visits/useVisitFacts.ts'
import { VisitActions } from '@/features/visits/VisitActions.tsx'
import { RetryBlock } from '@/ui/RetryBlock.tsx'

type VisitCardProps = {
  booking: Booking
  showClient: boolean
  showMoscowDeadline?: boolean
  role?: Role
}

/**
 * A button is rendered only when this role can run that action now.
 * Pay: nobody. The card is saved while booking. The only charge is the admin confirmation.
 * Confirm: admin, status held, and the confirmation window has not ended. One charge: the fee, or the
 *   service plus the fee. No funds cancels the booking. Staff and customer never.
 * Cancel: customer (own) or admin, status held or confirmed. Staff never.
 * Reschedule: customer (own) or admin, status held or confirmed. Staff never.
 * Complete: staff on their own confirmed visit, or admin on any confirmed visit, after the start. Customer never.
 * No-show: staff on their own confirmed visit, or admin on any confirmed visit, after the start. Customer never.
 * Review: customer, own booking, status completed, ended at most 2 days ago, no review yet.
 *   Admin hides an existing review. Staff never.
 */
export function VisitCard({ booking, showClient, showMoscowDeadline = false, role }: VisitCardProps) {
  const facts = useVisitFacts(booking, showClient)
  const zone = zoneOf(facts)
  return (
    <article className="visit-card">
      <FactsFailure facts={facts} showClient={showClient} />
      <dl className="visit-facts">
        <Fact label="Статус">
          <StatusBadge booking={booking} />
        </Fact>
        <WhoFacts booking={booking} facts={facts} zone={zone} />
        <MoneyFacts booking={booking} facts={facts} />
        <HoldFacts booking={booking} zone={zone} showMoscowDeadline={showMoscowDeadline} />
        <CancelFacts booking={booking} zone={zone} />
        {showClient ? <ClientFacts customer={facts.customer} /> : null}
      </dl>
      <VisitActions booking={booking} role={role} />
    </article>
  )
}

/** The first real load error among the visit's facts, with one retry for all of them. */
function FactsFailure({ facts, showClient }: { facts: VisitFacts; showClient: boolean }) {
  const queries = [facts.organization, facts.service, facts.personnel, showClient ? facts.customer : null]
  const failures = queries
    .map((query) => (query?.isError ? surfacedError(query.error) : null))
    .filter((text): text is string => text !== null)
  if (failures.length === 0) return null
  function retry() {
    void facts.organization.refetch()
    void facts.service.refetch()
    void facts.personnel.refetch()
    if (showClient) void facts.customer.refetch()
  }
  return <RetryBlock className="visits__list" message={failures[0]} onRetry={retry} />
}
