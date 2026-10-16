/** Where the orb should go: the centre and width of a `.landing-slot`, plus its shader settings. */
export type SlotTarget = {
  cx: number
  cy: number
  width: number
  k: number
  h: number
}

const DEFAULT_K = 0.9
const DEFAULT_H = 0.5

function measure(node: HTMLElement): SlotTarget | null {
  const box = node.getBoundingClientRect()
  if (!box.width) return null
  return {
    cx: box.left + box.width / 2,
    cy: box.top + box.height / 2,
    width: box.width,
    k: +(node.dataset.k || DEFAULT_K),
    h: +(node.dataset.h || DEFAULT_H),
  }
}

function distanceFromCentre(target: SlotTarget, width: number, height: number): number {
  return Math.abs(target.cy - height / 2) + Math.abs(target.cx - width / 2) * 0.5
}

/** The slot closest to the middle of the screen, or null when none is on the page. */
export function nearestSlot(width: number, height: number): SlotTarget | null {
  let best: SlotTarget | null = null
  let bestDistance = 1e9
  for (const node of document.querySelectorAll<HTMLElement>('.landing-slot')) {
    const target = measure(node)
    if (!target) continue
    const distance = distanceFromCentre(target, width, height)
    if (distance >= bestDistance) continue
    best = target
    bestDistance = distance
  }
  return best
}
