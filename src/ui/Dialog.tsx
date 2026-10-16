import { useEffect, useId, useRef, type MouseEvent, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'

const focusable =
  'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), a[href]'

type DialogProps = {
  title: string
  onClose: () => void
  pending?: boolean
  children: ReactNode
}

export function Dialog({ title, onClose, pending = false, children }: DialogProps) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const pendingRef = useLatest(pending)
  const onBackdrop = useBackdropClose(onClose, pendingRef)
  useModal(panelRef, onClose, pendingRef)
  return createPortal(
    <div className="dialog" onMouseDown={onBackdrop}>
      <div ref={panelRef} className="dialog__panel" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <h2 id={titleId}>{title}</h2>
        {children}
      </div>
    </div>,
    document.body,
  )
}

/** A click on the backdrop itself (not on the panel) closes, unless an action is pending. */
function useBackdropClose(onClose: () => void, pendingRef: RefObject<boolean>) {
  const closeRef = useLatest(onClose)
  return (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget && !pendingRef.current) closeRef.current()
  }
}

/** A ref that always holds the latest value (read inside long-lived listeners). */
function useLatest<T>(value: T): RefObject<T> {
  const ref = useRef(value)
  ref.current = value
  return ref
}

/** Modal behaviour: scroll lock, initial focus, Escape to close, Tab kept inside, focus restored. */
function useModal(
  panelRef: RefObject<HTMLDivElement | null>,
  close: () => void,
  pendingRef: RefObject<boolean>,
) {
  const closeRef = useLatest(close)
  useEffect(() => {
    const restore = takeOver(panelRef.current)
    function onKey(event: KeyboardEvent) {
      handleKey(event, panelRef.current, () => closeRef.current(), pendingRef.current)
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      restore()
    }
  }, [panelRef, closeRef, pendingRef])
}

/** Lock page scroll and focus the panel; the returned function undoes both. */
function takeOver(panel: HTMLElement | null): () => void {
  const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
  const previousOverflow = document.body.style.overflow
  document.body.style.overflow = 'hidden'
  panel?.querySelector<HTMLElement>(focusable)?.focus()
  return () => {
    document.body.style.overflow = previousOverflow
    previous?.focus()
  }
}

function handleKey(event: KeyboardEvent, panel: HTMLElement | null, close: () => void, pending: boolean) {
  if (event.key === 'Escape') {
    if (pending) return
    event.preventDefault()
    close()
    return
  }
  if (event.key === 'Tab' && panel) trapTab(event, panel)
}

/** Tab past the last element wraps to the first, Shift+Tab before the first to the last. */
function trapTab(event: KeyboardEvent, panel: HTMLElement) {
  const items = [...panel.querySelectorAll<HTMLElement>(focusable)]
  if (items.length === 0) return
  const first = items[0]
  const last = items[items.length - 1]
  const active = document.activeElement
  if (event.shiftKey && (active === first || !panel.contains(active))) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && active === last) {
    event.preventDefault()
    first.focus()
  }
}
