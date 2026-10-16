import type { Generation } from '@/api/types.ts'

export type AiSession = {
  current: Generation | null
  previous: Generation | null
}

let session: AiSession = { current: null, previous: null }
const listeners = new Set<() => void>()

export function readAiSession(): AiSession {
  return session
}

export function subscribeAiSession(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function publish(next: AiSession) {
  session = next
  for (const listener of listeners) listener()
}

/** The job just queued in this browser session. The one before it stays visible. */
export function rememberGeneration(generation: Generation) {
  const current = session.current
  if (current && current.id !== generation.id) {
    publish({ current: generation, previous: current })
    return
  }
  publish({ current: generation, previous: session.previous })
}

/** Poll result for a job already on screen. Does not start a second history entry. */
export function syncGeneration(generation: Generation) {
  if (session.current?.id === generation.id) {
    if (session.current === generation) return
    publish({ current: generation, previous: session.previous })
    return
  }
  if (session.previous?.id === generation.id && session.previous !== generation) {
    publish({ current: session.current, previous: generation })
  }
}
