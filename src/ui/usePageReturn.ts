import { useEffect, useRef } from 'react'

/**
 * Calls `onReturn` when the window regains focus or the tab becomes visible again
 * (with `onlyVisible`, a switch to a hidden tab is ignored).
 */
export function usePageReturn(onReturn: () => void, onlyVisible = true) {
  const latest = useRef(onReturn)
  latest.current = onReturn
  useEffect(() => {
    const refresh = () => {
      if (onlyVisible && document.visibilityState === 'hidden') return
      latest.current()
    }
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [onlyVisible])
}
