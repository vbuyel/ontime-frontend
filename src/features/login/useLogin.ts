import { useEffect, useState } from 'react'
import { useForm, type UseFormReturn } from 'react-hook-form'
import { useLocation, useNavigate } from 'react-router'
import { z } from 'zod'
import { isApiError, type ApiError } from '@/api/http.ts'
import { destinationAfterLogin, readFromState } from '@/auth/access.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { acknowledgeLoginRedirect, allowReturn } from '@/auth/session.ts'
import { zodResolver } from '@/auth/zodResolver.ts'
import { rateLimitText, useCountdown } from '@/features/entry/form.ts'
import { clearAccountNotice, peekAccountNotice } from '@/features/settings/notice.ts'

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, 'Укажите почту').pipe(z.email('Укажите почту')),
  password: z.string().min(1, 'Введите пароль'),
})

export type LoginValues = z.infer<typeof loginSchema>

type LoginFailure = { kind: 'credentials' } | { kind: 'rate'; until: number } | { kind: 'message'; text: string }

function failureText(failure: LoginFailure | null, wait: number): string | null {
  if (failure?.kind === 'credentials') return 'Неверная почта или пароль'
  if (failure?.kind === 'rate') return rateLimitText(wait)
  return failure?.kind === 'message' ? failure.text : null
}

function rateFailure(error: ApiError): LoginFailure {
  const wait = error.retryAfter ?? 0
  return { kind: 'rate', until: Date.now() + Math.max(0, wait) * 1000 }
}

function setFieldErrors(form: UseFormReturn<LoginValues>, fields: Record<string, string>) {
  for (const [field, message] of Object.entries(fields)) {
    if (field === 'email' || field === 'password') form.setError(field, { message })
  }
}

/** The banner failure for an error, or null when it was put on the form's fields. */
function readLoginFailure(error: unknown, form: UseFormReturn<LoginValues>): LoginFailure | null {
  if (!isApiError(error)) return { kind: 'message', text: 'Нет соединения с сервером' }
  if (error.status === 429) return rateFailure(error)
  const hasFields = Object.keys(error.fields).length > 0
  if ((error.status === 401 || error.status === 422) && !hasFields) return { kind: 'credentials' }
  if (!hasFields) return { kind: 'message', text: error.detail }
  setFieldErrors(form, error.fields)
  return null
}

type Attempt = {
  from: string | null
  paused: boolean
  form: UseFormReturn<LoginValues>
  setFailure: (failure: LoginFailure | null) => void
}

function useSignIn({ from, paused, form, setFailure }: Attempt) {
  const auth = useAuth()
  const navigate = useNavigate()
  return async (values: LoginValues) => {
    if (paused) return
    setFailure(null)
    try {
      const signedIn = await auth.login(values.email, values.password)
      clearAccountNotice()
      navigate(destinationAfterLogin(signedIn.role, from), { replace: true })
    } catch (error) {
      setFailure(readLoginFailure(error, form))
    }
  }
}

export function useLogin() {
  const location = useLocation()
  const from = readFromState(location.state)
  const [failure, setFailure] = useState<LoginFailure | null>(null)
  const wait = useCountdown(failure?.kind === 'rate' ? failure.until : null)
  const form = useForm<LoginValues>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } })
  useEffect(() => {
    acknowledgeLoginRedirect()
    allowReturn()
  }, [])
  const onSubmit = useSignIn({ from, paused: wait > 0, form, setFailure })
  const notice = peekAccountNotice(location.state)
  return { form, from, notice, paused: wait > 0, formError: failureText(failure, wait), onSubmit }
}
