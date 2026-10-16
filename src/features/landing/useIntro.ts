import { useEffect, useState } from 'react'
import { prefersReducedMotion } from '@/features/landing/useReveal.ts'

type Intro = {
  /** The page behind the intro is shown. */
  ready: boolean
  /** The intro overlay is removed. */
  gone: boolean
  /** The overlay is playing its exit. */
  go: boolean
  /** Scrolling is locked. */
  lock: boolean
}

const START: Intro = { ready: false, gone: false, go: false, lock: true }

const SKIPPED: Intro = { ready: true, gone: true, go: false, lock: false }

const PHONE_WIDTH = '(max-width:860px)'

const STEPS: readonly { at: number; patch: Partial<Intro> }[] = [
  { at: 900, patch: { go: true } },
  { at: 1700, patch: { ready: true } },
  { at: 2700, patch: { lock: false, ready: true, gone: true } },
]

/** The opening animation; it is skipped for reduced motion and on phones. */
export function useIntro(): Intro {
  const [intro, setIntro] = useState(START)
  useEffect(() => {
    if (prefersReducedMotion() || window.matchMedia(PHONE_WIDTH).matches) {
      setIntro(SKIPPED)
      return
    }
    const timers = STEPS.map(({ at, patch }) =>
      window.setTimeout(() => setIntro((current) => ({ ...current, ...patch })), at),
    )
    return () => timers.forEach((timer) => clearTimeout(timer))
  }, [])
  return intro
}
