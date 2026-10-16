import { BusyButton } from '@/ui/BusyButton.tsx'
import { rateLimitText, type Banner } from '@/features/entry/form.ts'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'

/** A settings form's banner; a rate limit counts down to the next allowed try. */
export function FormNotice({ banner, wait }: { banner: Banner | null; wait: number }) {
  if (!banner) return null
  if (banner.kind === 'rate') return <ErrorMessage>{rateLimitText(wait)}</ErrorMessage>
  if (banner.kind === 'phone') return <ErrorMessage>Этот телефон уже зарегистрирован.</ErrorMessage>
  if (banner.kind === 'email') return <ErrorMessage>Эта почта уже зарегистрирована.</ErrorMessage>
  return <ErrorMessage>{banner.text}</ErrorMessage>
}

type SaveButtonProps = { pending: boolean; disabled: boolean; label?: string }

/** A settings form's submit button. */
export function SaveButton({ pending, disabled, label = 'Сохранить' }: SaveButtonProps) {
  return (
    <BusyButton type="submit" variant="primary" pending={pending} disabled={disabled} busyLabel="Сохраняем…">
      {label}
    </BusyButton>
  )
}
