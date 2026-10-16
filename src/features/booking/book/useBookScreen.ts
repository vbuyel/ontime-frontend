import { useEffect, useMemo, useRef, useState } from 'react'
import type { User } from '@/api/types.ts'
import { BookingFlow, type Screen, type Wizard } from '@/features/booking/book/flow.ts'
import type { BookSources } from '@/features/booking/book/sources.ts'
import { useStripeReturn } from '@/features/booking/book/stripeReturn.ts'
import { useSubmitBooking } from '@/features/booking/book/submit.ts'
import type { StripeReturn } from '@/features/booking/query.ts'

function useFlow(user: User | null): BookingFlow | null {
  const role = user?.role
  const personnelId = user?.personnel_id ?? null
  return useMemo(() => (role ? new BookingFlow(role, personnelId) : null), [role, personnelId])
}

/** Moves focus to the step heading on every step change after the first one. */
export function useStepFocus(screen: Screen | null) {
  const titleRef = useRef<HTMLHeadingElement>(null)
  const opened = useRef(false)
  const stepKey = screen?.kind === 'wizard' ? screen.wizard.step : screen?.kind
  useEffect(() => {
    if (!stepKey) return
    if (!opened.current) {
      opened.current = true
      return
    }
    titleRef.current?.focus()
  }, [stepKey])
  return titleRef
}

type StartState = { flow: BookingFlow | null; screen: Screen | null; blocked: boolean }

/** Opens the wizard once the address is checked, unless a Stripe return is being resolved. */
function useStartWizard({ flow, screen, blocked }: StartState, sources: BookSources, setScreen: (s: Screen) => void) {
  const ready = Boolean(flow) && !blocked && sources.catalogReady && !screen
  useEffect(() => {
    if (!ready || !flow) return
    setScreen({ kind: 'wizard', wizard: flow.start(sources.start(true)) })
    // Runs when it becomes ready; `sources.start` is rebuilt on each render.
  }, [ready, flow])
}

/** The page's current screen and every way to change it. */
export function useBookScreen(user: User | null, sources: BookSources, stripeReturn: StripeReturn | null) {
  const [screen, setScreen] = useState<Screen | null>(null)
  const [returnProblem, setReturnProblem] = useState<string | null>(null)
  const flow = useFlow(user)
  useStripeReturn(stripeReturn, sources, { setScreen, setReturnProblem })
  useStartWizard({ flow, screen, blocked: Boolean(stripeReturn || returnProblem) }, sources, setScreen)
  function patchWizard(patch: (current: Wizard) => Wizard) {
    setScreen((current) => (current?.kind === 'wizard' ? { kind: 'wizard', wizard: patch(current.wizard) } : current))
  }
  function restart() {
    if (!flow) return
    setReturnProblem(null)
    setScreen({ kind: 'wizard', wizard: flow.start(sources.start(false)) })
  }
  const submit = useSubmitBooking({ setScreen, patchWizard })
  return { screen, setScreen, returnProblem, flow, patchWizard, restart, submit }
}

export type BookScreen = ReturnType<typeof useBookScreen>
