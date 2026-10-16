import { billingFailure } from '@/features/manage/billingView.ts'
import { BusyButton } from '@/ui/BusyButton.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { useRedirect } from '@/ui/useRedirect.ts'

type RedirectButtonProps = {
  label: string
  busyLabel: string
  badUrlText: string
  request: () => Promise<{ url: string }>
}

/** Opens a Stripe page (card setup, payouts onboarding) from the billing screen. */
export function RedirectButton({ label, busyLabel, badUrlText, request }: RedirectButtonProps) {
  const redirect = useRedirect({ request, describe: billingFailure, badUrlText })
  return (
    <div className="manage__list">
      {redirect.error ? <ErrorMessage>{redirect.error}</ErrorMessage> : null}
      <BusyButton
        variant="primary"
        pending={redirect.pending}
        busyLabel={busyLabel}
        onClick={() => void redirect.open()}
      >
        {label}
      </BusyButton>
    </div>
  )
}
