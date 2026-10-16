import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { bookingsApi } from '@/api/bookings.ts'
import { personnelApi } from '@/api/personnel.ts'
import { salonDay } from '@/features/booking/time.ts'
import { dayBounds, isCalendarDay } from '@/features/work/day.ts'
import { useOrganization } from '@/features/common/useOrganization.ts'

const pageLimit = 50

type Bounds = { from: string; to: string } | null



function useDayBookings(personnelId: string, bounds: Bounds) {
  return useInfiniteQuery({
    queryKey: ['bookings', 'day', personnelId, bounds?.from ?? '', bounds?.to ?? ''],
    enabled: personnelId !== '' && bounds !== null,
    initialPageParam: null as string | null,
    retry: false,
    queryFn: ({ pageParam, signal }) => {
      const filter = { personnel_id: personnelId, from: bounds?.from, to: bounds?.to }
      return bookingsApi.list({ ...filter, cursor: pageParam, limit: pageLimit }, { auth: true, signal })
    },
    getNextPageParam: (page) => page.next_cursor || undefined,
  })
}

export type DayBookings = ReturnType<typeof useDayBookings>

/** The master's weekly hours and the exceptions on the chosen day. */
export function useDayHours(personnelId: string, selected: string | null) {
  const hours = useQuery({
    queryKey: ['working-hours', personnelId],
    enabled: personnelId !== '',
    retry: false,
    queryFn: ({ signal }) => personnelApi.listWorkingHours(personnelId, { auth: true, signal }),
  })
  const exceptions = useQuery({
    queryKey: ['schedule-exceptions', personnelId, selected ?? ''],
    enabled: personnelId !== '' && selected !== null,
    retry: false,
    queryFn: ({ signal }) => {
      const range = { from_day: selected ?? '', to_day: selected ?? '' }
      return personnelApi.listScheduleExceptions(personnelId, range, { auth: true, signal })
    },
  })
  return { hours, exceptions }
}

export type DayHours = ReturnType<typeof useDayHours>

/** The chosen day starts empty and becomes today once the salon's zone is known. */
function useChosenDay(today: string | null) {
  const [day, setDay] = useState<string | null>(null)
  useEffect(() => {
    if (!today || day) return
    setDay(today)
  }, [today, day])
  return { selected: day && isCalendarDay(day) ? day : null, setDay }
}

export function useWorkDay(personnelId: string, organizationId: string) {
  const organization = useOrganization(organizationId)
  const timeZone = organization.data?.timezone
  const today = timeZone ? salonDay(timeZone, new Date()) : null
  const { selected, setDay } = useChosenDay(today)
  const bounds = selected && timeZone ? dayBounds(selected, timeZone) : null
  const bookings = useDayBookings(personnelId, bounds)
  const dayHours = useDayHours(personnelId, selected)
  return { organization, timeZone, today, selected, setDay, bounds, bookings, ...dayHours }
}

export type WorkDay = ReturnType<typeof useWorkDay>
