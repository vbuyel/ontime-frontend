import { useEffect } from 'react'

const REVEAL_SELECTOR = [
  '#feat .landing-hd',
  '#feat .landing-fr:not(.dk)',
  '#feat .landing-fr.dk',
  '#price .landing-hd',
  '#price .landing-pc',
  '#team .landing-hd',
  '#team .landing-tm > div',
  '#signup .landing-hd',
  '#signup .landing-signup-actions',
].join(', ')

const VISIBLE_SHARE = 0.15

export function prefersReducedMotion(): boolean {
  return matchMedia('(prefers-reduced-motion:reduce)').matches
}

function showWhenSeen(entry: IntersectionObserverEntry, observer: IntersectionObserver) {
  if (!entry.isIntersecting) return
  entry.target.classList.add('in')
  observer.unobserve(entry.target)
}

/** Fades the nodes in as they scroll into view; returns the cleanup. */
function revealOnScroll(nodes: NodeListOf<Element>): () => void {
  const observer = new IntersectionObserver(
    (entries) => entries.forEach((entry) => showWhenSeen(entry, observer)),
    { threshold: VISIBLE_SHARE },
  )
  nodes.forEach((node) => {
    node.classList.add('landing-rv')
    observer.observe(node)
  })
  return () => observer.disconnect()
}

export function useReveal() {
  useEffect(() => {
    const nodes = document.querySelectorAll(REVEAL_SELECTOR)
    if (!prefersReducedMotion()) return revealOnScroll(nodes)
    nodes.forEach((node) => node.classList.add('landing-rv', 'in'))
  }, [])
}
