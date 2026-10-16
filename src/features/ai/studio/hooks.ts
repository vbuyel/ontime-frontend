import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { aiApi } from '@/api/ai.ts'
import type { AiElement, Generation } from '@/api/types.ts'
import { toggleElement } from '@/features/ai/elements.ts'
import { MAX_REFERENCES, isFinished, photoProblem, type Reference } from '@/features/ai/studio/request.ts'
import { readAiSession, subscribeAiSession, syncGeneration } from '@/features/ai/session.ts'

const POLL_MS = 2000

/** A preview address for the file, released when the file changes or the view goes away. */
export function useObjectUrl(file: File | null): string | null {
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file])
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview)
  }, [preview])
  return preview
}

export function useObjectUrls(files: File[]): string[] {
  const previews = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files])
  useEffect(
    () => () => {
      for (const url of previews) URL.revokeObjectURL(url)
    },
    [previews],
  )
  return previews
}

/** The generation of this session, polled until it finishes; finishing refreshes the quota. */
export function useCurrentGeneration(): Generation | null {
  const queryClient = useQueryClient()
  const current = useSyncExternalStore(subscribeAiSession, readAiSession).current
  const currentId = current?.id
  const polled = useQuery<Generation>({
    queryKey: ['ai', 'generation', currentId],
    enabled: currentId != null && !isFinished(current),
    refetchInterval: (query) => (isFinished(query.state.data) ? false : POLL_MS),
    queryFn: ({ signal }) => aiApi.getGeneration(currentId as string, { auth: true, signal }),
  })
  useEffect(() => {
    if (!polled.data) return
    syncGeneration(polled.data)
    if (isFinished(polled.data)) void queryClient.invalidateQueries({ queryKey: ['ai', 'subscription'] })
  }, [polled.data, queryClient])
  return current ?? null
}

/** Reference photos and what to take from each; at most three. */
/** Picked files that fit, or why none are taken; too many is reported but the rest are kept. */
function referencesToAdd(picked: File[], have: number): { added: Reference[]; problem: string | null } {
  const problem = picked.map(photoProblem).find((text) => text !== null)
  if (problem) return { added: [], problem }
  const room = MAX_REFERENCES - have
  const added = picked.slice(0, Math.max(0, room)).map((item) => ({ file: item, take: [] }))
  return { added, problem: picked.length > room ? `Можно добавить не больше ${MAX_REFERENCES} фото.` : null }
}

export function useReferences(setFailure: (text: string | null) => void) {
  const [references, setReferences] = useState<Reference[]>([])
  function add(picked: File[]) {
    const { added, problem } = referencesToAdd(picked, references.length)
    setFailure(problem)
    if (added.length > 0) setReferences((current) => [...current, ...added])
  }
  function toggleTake(target: Reference, id: AiElement) {
    setReferences((current) =>
      current.map((item) => (item === target ? { ...item, take: toggleElement(item.take, id) } : item)),
    )
  }
  function remove(target: Reference) {
    setReferences((current) => current.filter((other) => other !== target))
  }
  return { references, add, toggleTake, remove }
}

export type References = ReturnType<typeof useReferences>

/** The client's own photo: the caller's (camera) when given, otherwise one picked here. */
export function useOwnPhoto(photo: File | null | undefined, setFailure: (text: string | null) => void) {
  const [picked, setPicked] = useState<File | null>(null)
  const external = photo !== undefined
  function onFile(next: File | null) {
    setFailure(null)
    const problem = next ? photoProblem(next) : null
    if (problem) setFailure(problem)
    setPicked(problem ? null : next)
  }
  return { external, file: external ? photo : picked, onFile }
}
