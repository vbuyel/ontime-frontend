import { useCallback, useEffect, useState } from 'react'
import type { GeoPoint } from '@/features/settings/addressForm.ts'

export type PositionState =
  | { status: 'idle' }
  | { status: 'pending' }
  | { status: 'ready'; point: GeoPoint }
  | { status: 'denied' }
  | { status: 'unavailable' }

/** Ask the browser (GPS / network) for the user's position while `enabled`. */
export function useCurrentPosition(enabled: boolean): { state: PositionState; retry: () => void } {
  const [state, setState] = useState<PositionState>({ status: 'idle' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!enabled) {
      setState({ status: 'idle' })
      return
    }
    if (!('geolocation' in navigator)) {
      setState({ status: 'unavailable' })
      return
    }
    let active = true
    setState({ status: 'pending' })
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (!active) return
        setState({ status: 'ready', point: { lat: position.coords.latitude, lon: position.coords.longitude } })
      },
      (error) => {
        if (!active) return
        setState({ status: error.code === error.PERMISSION_DENIED ? 'denied' : 'unavailable' })
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 5 * 60_000 },
    )
    return () => {
      active = false
    }
  }, [enabled, attempt])

  const retry = useCallback(() => setAttempt((value) => value + 1), [])
  return { state, retry }
}
