import type { FormEventHandler, ReactNode } from 'react'
import { Link } from 'react-router'
import { Button } from '@/ui/Button.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { Status, type StatusTone } from '@/ui/Status.tsx'
import { rateLimitText, type Banner } from '@/features/entry/form.ts'
import type { FormBannerState } from '@/features/entry/useFormBanner.ts'
import './entry.css'

type EntryFormProps = {
  title: string
  intro?: ReactNode
  banner: Banner | null
  wait?: number
  returnTo?: string | null
  pending: boolean
  paused?: boolean
  submitLabel: string
  pendingLabel: string
  onSubmit: FormEventHandler<HTMLFormElement>
  links?: ReactNode
  children: ReactNode
}

/** The banner, countdown and submit state every entry form takes from its banner hook and form. */
export function entryFormState(banner: FormBannerState, form: { formState: { isSubmitting: boolean } }) {
  return { banner: banner.banner, wait: banner.wait, paused: banner.paused, pending: form.formState.isSubmitting }
}

export function EntryForm(props: EntryFormProps) {
  const { title, intro, banner, wait = 0, returnTo = null, onSubmit, links, children } = props
  return (
    <div className="entry">
      <h1>{title}</h1>
      {intro ? <p className="entry__text">{intro}</p> : null}
      <FormBanner banner={banner} wait={wait} returnTo={returnTo} />
      <form className="entry__form" noValidate onSubmit={onSubmit}>
        {children}
        <SubmitButton {...props} />
      </form>
      {links ? <div className="entry__links">{links}</div> : null}
    </div>
  )
}

function SubmitButton({ pending, paused = false, submitLabel, pendingLabel }: EntryFormProps) {
  return (
    <Button type="submit" variant="primary" disabled={pending || paused} aria-busy={pending || undefined}>
      {pending ? pendingLabel : submitLabel}
    </Button>
  )
}

type EntryStatusProps = {
  title: string
  tone: StatusTone
  label: string
  text?: string
  action?: ReactNode
}

export function EntryStatus({ title, tone, label, text, action }: EntryStatusProps) {
  return (
    <div className="entry" role={tone === 'error' ? 'alert' : 'status'}>
      <h1>{title}</h1>
      <Status tone={tone}>{label}</Status>
      {text ? <p className="entry__text">{text}</p> : null}
      {action}
    </div>
  )
}

export function LoginLink({
  returnTo = null,
  variant = 'text',
}: {
  returnTo?: string | null
  variant?: 'text' | 'button'
}) {
  return (
    <Link
      className={variant === 'button' ? 'button button--primary' : 'text-link'}
      to="/login"
      state={returnTo ? { from: returnTo } : undefined}
    >
      Войти
    </Link>
  )
}

function FormBanner({ banner, wait, returnTo }: { banner: Banner | null; wait: number; returnTo: string | null }) {
  if (!banner) return null
  if (banner.kind === 'phone') {
    return <AccountExists text="Этот телефон уже зарегистрирован." returnTo={returnTo} />
  }
  if (banner.kind === 'email') {
    return <AccountExists text="Эта почта уже зарегистрирована." returnTo={returnTo} />
  }
  const text = banner.kind === 'rate' ? rateLimitText(wait) : banner.text
  return <ErrorMessage>{text}</ErrorMessage>
}

function AccountExists({ text, returnTo }: { text: string; returnTo: string | null }) {
  return (
    <div className="entry__note">
      <ErrorMessage>{text}</ErrorMessage>
      <LoginLink returnTo={returnTo} />
    </div>
  )
}
