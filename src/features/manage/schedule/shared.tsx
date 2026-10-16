import type { InfiniteData, UseInfiniteQueryResult } from '@tanstack/react-query'
import type { Page } from '@/api/http.ts'
import type { Booking, Personnel } from '@/api/types.ts'
import { errorText } from '@/features/visits/useVisitFacts.ts'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { LoadMoreButton } from '@/ui/LoadMoreButton.tsx'
import { RetryBlock } from '@/ui/RetryBlock.tsx'
import { SelectField } from '@/ui/SelectField.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'

export const pageLimit = 10

export type BookingPages = UseInfiniteQueryResult<InfiniteData<Page<Booking>>, Error>
export type PersonnelPages = UseInfiniteQueryResult<InfiniteData<Page<Personnel>>, Error>

/** The master filter shared by both schedule views. */
export type MasterChoice = {
  masters: Personnel[]
  personnel: PersonnelPages
  masterId: string
  onMaster: (id: string) => void
}

/** Loaded masters as options; a chosen master not loaded yet still appears. */
function masterOptions(masters: Personnel[], masterId: string) {
  const options = masters.map((master) => ({ value: master.id, label: master.name.trim() || 'Мастер' }))
  if (masterId && !options.some((option) => option.value === masterId)) {
    options.push({ value: masterId, label: 'Мастер' })
  }
  return options
}

export function MasterFilter({ masters, personnel, masterId, onMaster }: MasterChoice) {
  if (personnel.isPending) return <Skeleton height={68} width="220px" />
  return (
    <>
      <SelectField
        label="Мастер"
        placeholder="Все мастера"
        value={masterId}
        options={masterOptions(masters, masterId)}
        onChange={(event) => onMaster(event.target.value)}
      />
      <LoadMoreButton query={personnel} label="Показать ещё мастеров" />
    </>
  )
}

export function PersonnelState({ personnel }: { personnel: PersonnelPages }) {
  if (personnel.isError && !personnel.data) {
    return (
      <RetryBlock
        className="manage__list"
        message={errorText(personnel.error)}
        onRetry={() => void personnel.refetch()}
      />
    )
  }
  if (personnel.isFetchNextPageError) return <ErrorMessage>{errorText(personnel.error)}</ErrorMessage>
  return null
}

export function BookingsError({ bookings }: { bookings: BookingPages }) {
  if (!bookings.isError || bookings.data) return null
  return (
    <RetryBlock className="manage__list" message={errorText(bookings.error)} onRetry={() => void bookings.refetch()} />
  )
}

export function MoreRows({ query }: { query: BookingPages }) {
  if (!query.data) return null
  return (
    <>
      {query.isFetchNextPageError ? <ErrorMessage>{errorText(query.error)}</ErrorMessage> : null}
      <LoadMoreButton query={query} />
    </>
  )
}
