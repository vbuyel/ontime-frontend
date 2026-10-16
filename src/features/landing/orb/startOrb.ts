import { Orb } from '@/features/landing/orb/Orb.ts'
import { nearestSlot } from '@/features/landing/orb/slots.ts'

const PHONE_WIDTH = '(max-width:860px)'
const REDUCED_MOTION = '(prefers-reduced-motion:reduce)'

function createOrb(canvas: HTMLCanvasElement): Orb | null {
  try {
    return new Orb(canvas, window.matchMedia(REDUCED_MOTION))
  } catch {
    return null
  }
}

/** Keeps the orb sized to the window and turning toward the pointer; returns the undo. */
function listen(orb: Orb): () => void {
  const onResize = () => orb.resize()
  const onPointer = (event: PointerEvent) => orb.pointerMoved(event)
  orb.resize()
  addEventListener('resize', onResize)
  addEventListener('pointermove', onPointer)
  return () => {
    removeEventListener('resize', onResize)
    removeEventListener('pointermove', onPointer)
  }
}

/** Draws a frame per animation tick (idle while the window is phone-sized); returns the stop. */
function runLoop(orb: Orb, phone: MediaQueryList): () => void {
  let raf = 0
  let stopped = false
  const step = () => {
    if (stopped) return
    if (!phone.matches) orb.frame(nearestSlot(orb.size.width, orb.size.height))
    raf = requestAnimationFrame(step)
  }
  raf = requestAnimationFrame(step)
  return () => {
    stopped = true
    cancelAnimationFrame(raf)
  }
}

/** Starts drawing the orb on `canvas` (not on phones); returns the function that stops it. */
export function startOrb(canvas: HTMLCanvasElement): (() => void) | undefined {
  const phone = window.matchMedia(PHONE_WIDTH)
  if (phone.matches) return
  const orb = createOrb(canvas)
  if (!orb) return
  const unlisten = listen(orb)
  const stopLoop = runLoop(orb, phone)
  return () => {
    stopLoop()
    unlisten()
    orb.dispose()
  }
}
