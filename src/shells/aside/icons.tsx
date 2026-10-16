import type { ReactNode } from 'react'

type IconProps = { size: number; strokeWidth?: string; children: ReactNode }

/** Feather-style stroke icon; the shapes come in as children. */
function StrokeIcon({ size, strokeWidth = '2', children }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export function ChevronLeftIcon() {
  return (
    <StrokeIcon size={18}>
      <polyline points="15 18 9 12 15 6" />
    </StrokeIcon>
  )
}

export function ChevronRightIcon() {
  return (
    <StrokeIcon size={16}>
      <polyline points="9 18 15 12 9 6" />
    </StrokeIcon>
  )
}

export function CheckIcon() {
  return (
    <StrokeIcon size={13} strokeWidth="2.5">
      <polyline points="20 6 9 17 4 12" />
    </StrokeIcon>
  )
}

export function CopyIcon() {
  return (
    <StrokeIcon size={13}>
      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </StrokeIcon>
  )
}

export function ExternalLinkIcon() {
  return (
    <StrokeIcon size={13}>
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <polyline points="15 3 21 3 21 9" />
      <line x1="10" y1="14" x2="21" y2="3" />
    </StrokeIcon>
  )
}

export function CalendarIcon() {
  return (
    <StrokeIcon size={15}>
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </StrokeIcon>
  )
}

export function ListIcon() {
  return (
    <StrokeIcon size={15}>
      <line x1="8" y1="6" x2="21" y2="6" />
      <line x1="8" y1="12" x2="21" y2="12" />
      <line x1="8" y1="18" x2="21" y2="18" />
      <line x1="3" y1="6" x2="3.01" y2="6" />
      <line x1="3" y1="12" x2="3.01" y2="12" />
      <line x1="3" y1="18" x2="3.01" y2="18" />
    </StrokeIcon>
  )
}

export function TeamIcon() {
  return (
    <StrokeIcon size={15}>
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </StrokeIcon>
  )
}

export function ImageIcon() {
  return (
    <StrokeIcon size={15}>
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <polyline points="21 15 16 10 5 21" />
    </StrokeIcon>
  )
}
