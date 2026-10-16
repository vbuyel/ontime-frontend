import { useCallback, useEffect, useRef, type Dispatch, type RefObject, type SetStateAction } from 'react'
import { prefersReducedMotion } from '@/features/landing/useReveal.ts'

/** Height of the sticky navigation the pinned section sits under. */
const NAV_HEIGHT = 60

const LAST_PANEL = 3

function resetLayout(flow: HTMLElement, track: HTMLElement): number {
  flow.style.height = 'auto'
  track.style.transform = 'none'
  return 0
}

/** Sizes the pinned section so scrolling it slides the track; returns how far the track moves. */
function measureLayout(flow: HTMLElement, track: HTMLElement): number | null {
  const last = track.lastElementChild as HTMLElement | null
  if (!last) return null
  const padding = parseFloat(getComputedStyle(track).paddingLeft)
  const maxX = Math.max(0, last.offsetLeft + last.offsetWidth + padding - window.innerWidth)
  flow.style.height = `${maxX + window.innerHeight - NAV_HEIGHT}px`
  return maxX
}

/** Panels fade the further their centre is from the middle of the screen. */
function fadeByDistance(track: HTMLElement) {
  const width = window.innerWidth
  for (const child of track.children) {
    const box = child.getBoundingClientRect()
    const distance = Math.abs(box.left + box.width / 2 - width / 2) / width
    ;(child as HTMLElement).style.opacity = String(1 - Math.min(0.55, distance * 0.8))
  }
}

type Frame = {
  flow: HTMLElement
  track: HTMLElement
  bar: HTMLElement | null
  maxX: number
}

function paintFrame({ flow, track, bar, maxX }: Frame) {
  const top = flow.getBoundingClientRect().top
  const progress = maxX ? Math.min(1, Math.max(0, (NAV_HEIGHT - top) / maxX)) : 0
  track.style.transform = `translateX(${-progress * maxX}px)`
  if (bar) bar.style.width = `${progress * 100}%`
  fadeByDistance(track)
}

type FlowRefs = {
  flow: RefObject<HTMLElement | null>
  track: RefObject<HTMLDivElement | null>
  bar: RefObject<HTMLElement | null>
  maxX: RefObject<number>
}

/** Keeps the section's height and the track's reach in step with the window and the shown step. */
function useFlowLayout(mobile: boolean, refs: FlowRefs, watched: unknown, panel: number) {
  const layout = useCallback(() => {
    const flow = refs.flow.current
    const track = refs.track.current
    if (!flow || !track) return
    const maxX = mobile ? resetLayout(flow, track) : measureLayout(flow, track)
    if (maxX !== null) refs.maxX.current = maxX
  }, [mobile, refs.flow, refs.track, refs.maxX])
  useEffect(() => {
    layout()
    addEventListener('resize', layout)
    return () => removeEventListener('resize', layout)
  }, [layout, watched, panel])
}

/** Slides the track and fills the progress bar as the page scrolls (wide screens only). */
function useFlowAnimation(mobile: boolean, refs: FlowRefs) {
  useEffect(() => {
    if (mobile) return
    let raf = 0
    const loop = () => {
      const flow = refs.flow.current
      const track = refs.track.current
      if (flow && track) paintFrame({ flow, track, bar: refs.bar.current, maxX: refs.maxX.current })
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [mobile, refs.flow, refs.track, refs.bar, refs.maxX])
}

function scrollToPanel(flow: HTMLElement, mobile: boolean, maxX: number, index: number) {
  if (mobile) {
    flow.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
    return
  }
  window.scrollTo({ top: flow.offsetTop - NAV_HEIGHT + (maxX * index) / LAST_PANEL, behavior: 'smooth' })
}

type PanelState = [panel: number, setPanel: Dispatch<SetStateAction<number>>]

/** Drives the horizontal "scroll the steps" section on wide screens and the plain list on phones. */
export function useFlowScroll(mobile: boolean, watched: unknown, [panel, setPanel]: PanelState) {
  const refs: FlowRefs = {
    flow: useRef<HTMLElement>(null),
    track: useRef<HTMLDivElement>(null),
    bar: useRef<HTMLElement>(null),
    maxX: useRef(0),
  }
  useFlowLayout(mobile, refs, watched, panel)
  useFlowAnimation(mobile, refs)
  function goPanel(index: number) {
    setPanel(index)
    if (refs.flow.current) scrollToPanel(refs.flow.current, mobile, refs.maxX.current, index)
  }
  return { flowRef: refs.flow, trackRef: refs.track, barRef: refs.bar, goPanel }
}
