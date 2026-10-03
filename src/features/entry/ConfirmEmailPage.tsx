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

export function ConfirmEmailPage() {
  const [params] = useSearchParams()
  const token = params.get('token')?.trim() ?? ''
  const [attempt, setAttempt] = useState(0)
  const [phase, setPhase] = useState<Phase>(token ? { kind: 'working' } : { kind: 'invalid' })
  const wait = useCountdown(phase.kind === 'rate' ? phase.until : null)

  useEffect(() => {
    if (!token) return
    if (emailAlreadyConfirmed(token)) {
      forgetLocalSession()
      setPhase({ kind: 'success' })
      return
    }

    let active = true
    setPhase({ kind: 'working' })
    confirmEmailLink(token).then(
      () => {
        if (!active) return
        rememberConfirmedEmail(token)
        forgetLocalSession()
        setPhase({ kind: 'success' })
      },
      (error: unknown) => {
        if (!active) return
        setPhase(confirmFailure(error))
      },
    )
    return () => {
      active = false
    }
  }, [token, attempt])

  if (phase.kind === 'working') {
    return (
      <div className="entry" role="status" aria-busy="true">
        <h1>Подтверждение почты</h1>
        <p className="entry__text">Подтверждаем почту…</p>
      </div>
    )
  }

  if (phase.kind === 'success') {
    return (
      <EntryStatus
        title="Подтверждение почты"
        tone="success"
        label="Почта подтверждена"
        text="Адрес обновлён. Все сессии завершены — войдите снова."
        action={<LoginLink variant="button" />}
      />
    )
  }

  if (phase.kind === 'taken') {
    return (
      <EntryStatus
        title="Подтверждение почты"
        tone="error"
        label="Адрес занят"
        text="Этот адрес уже используется другим аккаунтом."
        action={<LoginLink variant="button" />}
      />
    )
  }

  if (phase.kind === 'invalid') {
    return (
      <EntryStatus
        title="Подтверждение почты"
        tone="error"
        label="Ссылка недействительна"
        text="Ссылка недействительна или устарела."
        action={<LoginLink variant="button" />}
      />
    )
  }

  if (phase.kind === 'offline') {
    return (
      <div className="entry" role="alert">
        <h1>Подтверждение почты</h1>
        <ErrorMessage>Нет соединения с сервером</ErrorMessage>
        <Button variant="primary" onClick={() => setAttempt((value) => value + 1)}>
          Повторить
        </Button>
      </div>
    )
  }

  const paused = wait > 0
  return (
    <div className="entry" role="alert">
      <h1>Подтверждение почты</h1>
      <ErrorMessage>{rateLimitText(wait)}</ErrorMessage>
      <Button variant="primary" disabled={paused} onClick={() => setAttempt((value) => value + 1)}>
        Повторить
      </Button>
    </div>
  )
}
