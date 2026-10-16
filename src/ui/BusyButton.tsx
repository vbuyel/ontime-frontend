import type { ComponentProps } from 'react'
import { Button } from '@/ui/Button.tsx'

type BusyButtonProps = ComponentProps<typeof Button> & {
  pending: boolean
  busyLabel: string
}

/** A button that is disabled and relabelled while its action runs. */
export function BusyButton({ pending, busyLabel, children, disabled, ...props }: BusyButtonProps) {
  return (
    <Button disabled={disabled ?? pending} aria-busy={pending || undefined} {...props}>
      {pending ? busyLabel : children}
    </Button>
  )
}
