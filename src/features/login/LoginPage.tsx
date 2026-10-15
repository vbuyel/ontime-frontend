import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router'
import { z } from 'zod'
import { isApiError } from '@/api/http.ts'
import { destinationAfterLogin, readFromState } from '@/auth/access.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { acknowledgeLoginRedirect, allowReturn } from '@/auth/session.ts'
import { zodResolver } from '@/auth/zodResolver.ts'
import { clearAccountNotice, peekAccountNotice } from '@/features/settings/notice.ts'
import { Button } from '@/ui/Button.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { TextField } from '@/ui/TextField.tsx'
import './login.css'

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, 'Укажите почту').pipe(z.email('Укажите почту')),
  password: z.string().min(1, 'Введите пароль'),
})

type LoginValues = z.infer<typeof loginSchema>

type LoginFailure = { kind: 'credentials' } | { kind: 'rate'; until: number } | { kind: 'message'; text: string }

export function LoginPage() {
  const auth = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = readFromState(location.state)
  const notice = peekAccountNotice(location.state)
  const [failure, setFailure] = useState<LoginFailure | null>(null)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    acknowledgeLoginRedirect()
    allowReturn()
  }, [])

  useEffect(() => {
    if (failure?.kind !== 'rate' || failure.until <= Date.now()) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [failure])

  const waitSeconds = failure?.kind === 'rate' ? Math.max(0, Math.ceil((failure.until - now) / 1000)) : 0
  const paused = waitSeconds > 0

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  const formError =
    failure?.kind === 'credentials'
      ? 'Неверная почта или пароль'
      : failure?.kind === 'rate'
        ? paused
          ? `Слишком много попыток. Повторите через ${waitSeconds} с.`
          : 'Слишком много попыток.'
        : failure?.kind === 'message'
          ? failure.text
          : null

  async function onSubmit(values: LoginValues) {
    if (paused) return
    setFailure(null)
    try {
      const signedIn = await auth.login(values.email, values.password)
      clearAccountNotice()
      navigate(destinationAfterLogin(signedIn.role, from), { replace: true })
    } catch (error) {
      if (isApiError(error) && error.status === 429) {
        const wait = error.retryAfter ?? 0
        setFailure({ kind: 'rate', until: Date.now() + Math.max(0, wait) * 1000 })
        return
      }
      if (isApiError(error) && (error.status === 401 || error.status === 422) && Object.keys(error.fields).length === 0) {
        setFailure({ kind: 'credentials' })
        return
      }
      if (isApiError(error) && Object.keys(error.fields).length > 0) {
        for (const [field, message] of Object.entries(error.fields)) {
          if (field === 'email' || field === 'password') form.setError(field, { message })
        }
        return
      }
      setFailure({
        kind: 'message',
        text: isApiError(error) ? error.detail : 'Нет соединения с сервером',
      })
    }
  }

  return (
    <div className="login">
      <h1>Вход</h1>
      {notice ? (
        <p className="login__notice" role="status">
          {notice}
        </p>
      ) : null}
      <form className="login__form" noValidate onSubmit={form.handleSubmit(onSubmit)}>
        {formError ? <ErrorMessage>{formError}</ErrorMessage> : null}
        <TextField
          label="Почта"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          autoFocus
          disabled={form.formState.isSubmitting}
          error={form.formState.errors.email?.message}
          {...form.register('email')}
        />
        <TextField
          label="Пароль"
          type="password"
          autoComplete="current-password"
          disabled={form.formState.isSubmitting}
          error={form.formState.errors.password?.message}
          {...form.register('password')}
        />
        <Button type="submit" variant="primary" disabled={form.formState.isSubmitting || paused}>
          {form.formState.isSubmitting ? 'Входим…' : 'Войти'}
        </Button>
      </form>
      <div className="login__links">
        <Link className="text-link" to="/forgot-password">
          Забыли пароль
        </Link>
        <Link className="text-link" to={from ? `/register?return=${encodeURIComponent(from)}` : '/register'}>
          Регистрация клиента
        </Link>
        <Link className="text-link" to="/register/individual">
          Регистрация ИП
        </Link>
        <Link className="text-link" to="/register/business">
          Регистрация юридического лица
        </Link>
      </div>
    </div>
  )
}
