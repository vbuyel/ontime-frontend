import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { forgetLocalSession } from '@/auth/session.ts'
import { EntryStatus, LoginLink } from '@/features/entry/EntryForm.tsx'
import {
  confirmEmailLink,
  confirmFailure,
  emailAlreadyConfirmed,
  rateLimitText,
  rememberConfirmedEmail,
  useCountdown,
  type ConfirmFailure,
} from '@/features/entry/form.ts'
import { Button } from '@/ui/Button.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'

type Phase = { kind: 'working' } | { kind: 'success' } | ConfirmFailure

const TITLE = 'Подтверждение почты'

/** Confirms the link once; `attempt` is bumped to try again. */
function useConfirmation(token: string, attempt: number): Phase {
  const [phase, setPhase] = useState<Phase>(token ? { kind: 'working' } : { kind: 'invalid' })
  useEffect(() => confirmOnce(token, setPhase), [token, attempt])
  return phase
}

function markConfirmed(token: string, setPhase: (phase: Phase) => void) {
  rememberConfirmedEmail(token)
  forgetLocalSession()
  setPhase({ kind: 'success' })
}

/** Starts the confirmation; the returned function drops its result when the page moves on. */
function confirmOnce(token: string, setPhase: (phase: Phase) => void): (() => void) | undefined {
  if (!token) return
  if (emailAlreadyConfirmed(token)) {
    forgetLocalSession()
    setPhase({ kind: 'success' })
    return
  }
  let active = true
  setPhase({ kind: 'working' })
  confirmEmailLink(token).then(
    () => active && markConfirmed(token, setPhase),
    (error: unknown) => active && setPhase(confirmFailure(error)),
  )
  return () => {
    active = false
  }
}

function ProblemStatus({ label, text }: { label: string; text: string }) {
  return <EntryStatus title={TITLE} tone="error" label={label} text={text} action={<LoginLink variant="button" />} />
}

function RetryAlert({ message, disabled, onRetry }: { message: string; disabled: boolean; onRetry: () => void }) {
  return (
    <div className="entry" role="alert">
      <h1>{TITLE}</h1>
      <ErrorMessage>{message}</ErrorMessage>
      <Button variant="primary" disabled={disabled} onClick={onRetry}>
        Повторить
      </Button>
    </div>
  )
}

function Working() {
  return (
    <div className="entry" role="status" aria-busy="true">
      <h1>{TITLE}</h1>
      <p className="entry__text">Подтверждаем почту…</p>
    </div>
  )
}

function Confirmed() {
  return (
    <EntryStatus
      title={TITLE}
      tone="success"
      label="Почта подтверждена"
      text="Адрес обновлён. Все сессии завершены — войдите снова."
      action={<LoginLink variant="button" />}
    />
  )
}

function PhaseView({ phase, wait, onRetry }: { phase: Phase; wait: number; onRetry: () => void }) {
  switch (phase.kind) {
    case 'working':
      return <Working />
    case 'success':
      return <Confirmed />
    case 'taken':
      return <ProblemStatus label="Адрес занят" text="Этот адрес уже используется другим аккаунтом." />
    case 'invalid':
      return <ProblemStatus label="Ссылка недействительна" text="Ссылка недействительна или устарела." />
    case 'offline':
      return <RetryAlert message="Нет соединения с сервером" disabled={false} onRetry={onRetry} />
    case 'rate':
      return <RetryAlert message={rateLimitText(wait)} disabled={wait > 0} onRetry={onRetry} />
  }
}

export function ConfirmEmailPage() {
  const [params] = useSearchParams()
  const token = params.get('token')?.trim() ?? ''
  const [attempt, setAttempt] = useState(0)
  const phase = useConfirmation(token, attempt)
  const wait = useCountdown(phase.kind === 'rate' ? phase.until : null)
  return <PhaseView phase={phase} wait={wait} onRetry={() => setAttempt((value) => value + 1)} />
}
