import { useState } from 'react'

const COLLAPSED_KEY = 'ontime_side_rail_collapsed'

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === 'true'
  } catch {
    return false
  }
}

function writeCollapsed(value: boolean) {
  try {
    localStorage.setItem(COLLAPSED_KEY, String(value))
  } catch {
    // ignore
  }
}

/** Collapsed / expanded rail, remembered in this browser. */
export function useCollapsedRail(): [boolean, () => void] {
  const [collapsed, setCollapsed] = useState(readCollapsed)
  function toggle() {
    setCollapsed((prev) => {
      const next = !prev
      writeCollapsed(next)
      return next
    })
  }
  return [collapsed, toggle]
}

/** Copies `url` to the clipboard; `copied` stays true for two seconds. */
export function useCopyLink(url: string): [boolean, () => void] {
  const [copied, setCopied] = useState(false)
  function copy() {
    if (!url) return
    void navigator.clipboard.writeText(url).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }
  return [copied, copy]
}
