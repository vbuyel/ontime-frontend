import type { ReactNode } from 'react'
import { LoadingBlock, type Bar } from '@/ui/LoadingBlock.tsx'
import { RetryBlock } from '@/ui/RetryBlock.tsx'

export function BookFrame({ children }: { children: ReactNode }) {
  return (
    <div className="book book-column">
      <h1>Запись</h1>
      {children}
    </div>
  )
}

export function Failure({ text, onRetry }: { text: string; onRetry: () => void }) {
  return (
    <BookFrame>
      <RetryBlock message={text} onRetry={onRetry} />
    </BookFrame>
  )
}

/** A dead end: a heading and an optional explanation. */
export function Unavailable({ title, note }: { title: string; note?: string }) {
  return (
    <BookFrame>
      <h2>{title}</h2>
      {note ? <p className="book__note">{note}</p> : null}
    </BookFrame>
  )
}

export function Loading({ bars }: { bars: readonly Bar[] }) {
  return (
    <BookFrame>
      <LoadingBlock className="book__list" bars={bars} />
    </BookFrame>
  )
}
