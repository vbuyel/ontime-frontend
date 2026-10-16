import { useCallback, useEffect, useState } from 'react'
import type { GeoPoint } from '@/features/settings/addressForm.ts'

export type PositionState =
  | { status: 'idle' }
  | { status: 'pending' }
  | { status: 'ready'; point: GeoPoint }
  | { status: 'denied' }
  | { status: 'unavailable' }

const POSITION_OPTIONS: PositionOptions = { enableHighAccuracy: true, timeout: 15_000, maximumAge: 5 * 60_000 }

/** One position request; the returned function makes a late answer be ignored. */
function requestPosition(setState: (state: PositionState) => void): () => void {
  let active = true
  setState({ status: 'pending' })
  navigator.geolocation.getCurrentPosition(
    (position) => {
      const point = { lat: position.coords.latitude, lon: position.coords.longitude }
      if (active) setState({ status: 'ready', point })
    },
    (error) => {
      if (active) setState({ status: error.code === error.PERMISSION_DENIED ? 'denied' : 'unavailable' })
    },
    POSITION_OPTIONS,
  )
  return () => {
    active = false
  }
}

/** Ask the browser (GPS / network) for the user's position while `enabled`. */
export function useCurrentPosition(enabled: boolean): { state: PositionState; retry: () => void } {
  const [state, setState] = useState<PositionState>({ status: 'idle' })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!enabled) return setState({ status: 'idle' })
    if (!('geolocation' in navigator)) return setState({ status: 'unavailable' })
    return requestPosition(setState)
  }, [enabled, attempt])
  const retry = useCallback(() => setAttempt((value) => value + 1), [])
  return { state, retry }
}
