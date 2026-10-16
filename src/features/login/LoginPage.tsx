import { Link } from 'react-router'
import { EmailField } from '@/features/entry/EmailField.tsx'
import { useLogin } from '@/features/login/useLogin.ts'
import { Button } from '@/ui/Button.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { FormTextField } from '@/ui/FormFields.tsx'
import './login.css'

function LoginLinks({ from }: { from: string | null }) {
  const customer = from ? `/register?return=${encodeURIComponent(from)}` : '/register'
  return (
    <div className="login__links">
      <Link className="text-link" to="/forgot-password">
        Забыли пароль
      </Link>
      <Link className="text-link" to={customer}>
        Регистрация клиента
      </Link>
      <Link className="text-link" to="/register/individual">
        Регистрация ИП
      </Link>
      <Link className="text-link" to="/register/business">
        Регистрация юридического лица
      </Link>
    </div>
  )
}

function Notice({ text }: { text: string }) {
  return (
    <p className="login__notice" role="status">
      {text}
    </p>
  )
}

export function LoginPage() {
  const { form, from, notice, paused, formError, onSubmit } = useLogin()
  const submitting = form.formState.isSubmitting
  return (
    <div className="login">
      <h1>Вход</h1>
      {notice ? <Notice text={notice} /> : null}
      <form className="login__form" noValidate onSubmit={form.handleSubmit(onSubmit)}>
        {formError ? <ErrorMessage>{formError}</ErrorMessage> : null}
        <EmailField form={form} autoFocus />
        <FormTextField form={form} name="password" label="Пароль" type="password" autoComplete="current-password" />
        <Button type="submit" variant="primary" disabled={submitting || paused}>
          {submitting ? 'Входим…' : 'Войти'}
        </Button>
      </form>
      <LoginLinks from={from} />
    </div>
  )
}
