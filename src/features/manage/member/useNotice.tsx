import { useState } from 'react'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'

/** A section's error banner and its quiet success note; showing one hides the other. */
export function useNotice() {
  const [banner, setBanner] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  function show(nextBanner: string | null, nextNote: string | null) {
    setBanner(nextBanner)
    setNote(nextNote)
  }
  return {
    banner,
    note,
    show,
    clear: () => show(null, null),
    fail: (text: string) => show(text, null),
    tell: (text: string) => show(null, text),
  }
}

export type Notice = ReturnType<typeof useNotice>

/** What a save attempt should say instead of saving: an error or a plain note. */
export type Refusal = { banner: string } | { note: string }

export function refuse(notice: Notice, refusal: Refusal) {
  if ('banner' in refusal) notice.fail(refusal.banner)
  else notice.tell(refusal.note)
}

/**
 * Runs one save at a time. The task returns the success note; a failure is turned into
 * the banner by `describe`.
 */
export function useNoticedSave(notice: Notice, describe: (error: unknown) => string) {
  const [pending, setPending] = useState(false)
  async function save(task: () => Promise<string>) {
    setPending(true)
    notice.clear()
    try {
      notice.tell(await task())
    } catch (error) {
      notice.fail(describe(error))
    } finally {
      setPending(false)
    }
  }
  return { pending, save }
}

export function NoticeLines({ notice }: { notice: Notice }) {
  return (
    <>
      {notice.banner ? <ErrorMessage>{notice.banner}</ErrorMessage> : null}
      {notice.note ? <p className="manage__note">{notice.note}</p> : null}
    </>
  )
}
