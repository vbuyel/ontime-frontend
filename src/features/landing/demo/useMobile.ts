import { useEffect, useState } from 'react'

const PHONE_WIDTH = '(max-width:860px)'

/** True on a phone-width screen; follows the window as it is resized. */
export function useMobile(): boolean {
  const [mobile, setMobile] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(PHONE_WIDTH).matches,
  )
  useEffect(() => {
    const query = window.matchMedia(PHONE_WIDTH)
    const sync = () => setMobile(query.matches)
    sync()
    query.addEventListener('change', sync)
    return () => query.removeEventListener('change', sync)
  }, [])
  return mobile
}
