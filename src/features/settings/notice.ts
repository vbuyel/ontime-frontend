import { useNavigate } from 'react-router'
import { forgetLocalSession, omitNextReturn } from '@/auth/session.ts'

export type AccountNotice = 'password' | 'password-email' | 'deleted' | 'disabled' | 'archived'

const NOTICE_KEY = 'ontime.account-notice'

const notices: Record<AccountNotice, string> = {
  password: 'Пароль изменён. Войдите заново: прежние сессии завершены.',
  'password-email':
    'Пароль изменён. Войдите со старой почтой и новым паролем. ' +
    'Новая почта заработает только после ссылки из письма и пока не действует.',
  deleted: 'Аккаунт удалён.',
  disabled: 'Вход отключён.',
  archived: 'Организация архивирована. Входы отключены.',
}

function isNotice(value: string | null): value is AccountNotice {
  return value !== null && Object.hasOwn(notices, value)
}

export function rememberAccountNotice(notice: AccountNotice) {
  try {
    sessionStorage.setItem(NOTICE_KEY, notice)
  } catch {
    // Private mode can reject storage. The login screen still receives the same notice in history state.
  }
}

export function peekAccountNotice(state: unknown): string | null {
  try {
    const stored = sessionStorage.getItem(NOTICE_KEY)
    if (isNotice(stored)) return notices[stored]
  } catch {
    // Ignore storage and fall through to history state.
  }
  if (typeof state !== 'object' || state === null || !('notice' in state)) return null
  const notice = state.notice
  return typeof notice === 'string' && isNotice(notice) ? notices[notice] : null
}

export function clearAccountNotice() {
  try {
    sessionStorage.removeItem(NOTICE_KEY)
  } catch {
    // Nothing to clear.
  }
}

/** Ends this device's session and opens the login page with the reason shown there. */
export function useLeaveToLogin() {
  const navigate = useNavigate()
  return (notice: AccountNotice) => {
    omitNextReturn()
    rememberAccountNotice(notice)
    forgetLocalSession()
    navigate('/login', { replace: true, state: { notice } })
  }
}
