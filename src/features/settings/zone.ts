import { useOwnOrganization } from '@/features/common/useOrganization.ts'
import { formatVisitMoment } from '@/features/visits/format.ts'

/**
 * Formats moments in the organization's zone: null while the zone loads,
 * a note when it is unknown.
 */
export function useZoneMoment(): (iso: string) => string | null {
  const { organization } = useOwnOrganization()
  const timeZone = organization.data?.timezone ?? null
  return (iso) => {
    if (timeZone) return formatVisitMoment(iso, timeZone)
    return organization.isPending ? null : 'Время организации неизвестно'
  }
}
