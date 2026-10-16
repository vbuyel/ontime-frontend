import { useCallback, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'

const RESTING = {
  '--orb-x': '0px',
  '--orb-y': '0px',
  '--orb-rx': '-15deg',
  '--orb-ry': '0deg',
  '--orb-scale': '1',
} as CSSProperties

/** Orb position for a pointer at (nx, ny), both from -0.5 to 0.5 across the hero. */
function orbAt(nx: number, ny: number): CSSProperties {
  return {
    '--orb-x': `${nx * 36}px`,
    '--orb-y': `${ny * 28}px`,
    '--orb-rx': `${-15 + ny * -12}deg`,
    '--orb-ry': `${nx * 18}deg`,
    '--orb-scale': `${1 + Math.min(0.08, Math.hypot(nx, ny) * 0.12)}`,
  } as CSSProperties
}

/** The hero's orbs lean toward the pointer, unless the person prefers reduced motion. */
export function useHeroOrb() {
  const heroRef = useRef<HTMLElement>(null)
  const [orbStyle, setOrbStyle] = useState<CSSProperties>(RESTING)
  const reduceMotion = useRef(
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion:reduce)').matches,
  )
  const onPointerMove = useCallback((e: ReactPointerEvent<HTMLElement>) => {
    const el = heroRef.current
    if (reduceMotion.current || !el) return
    const rect = el.getBoundingClientRect()
    setOrbStyle(orbAt((e.clientX - rect.left) / rect.width - 0.5, (e.clientY - rect.top) / rect.height - 0.5))
  }, [])
  const onPointerLeave = useCallback(() => setOrbStyle(RESTING), [])
  return { heroRef, orbStyle, onPointerMove, onPointerLeave }
}
