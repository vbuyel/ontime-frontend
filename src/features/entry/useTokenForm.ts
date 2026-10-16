import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useSearchParams } from 'react-router'
import { zodResolver } from '@/auth/zodResolver.ts'
import { newPasswordSchema, type NewPasswordValues } from '@/features/entry/form.ts'
import { useFormBanner, type Attempt } from '@/features/entry/useFormBanner.ts'

/** A new-password form opened from an e-mailed link: the token, a broken-link text, the form. */
export function useTokenForm(brokenText: string) {
  const [params] = useSearchParams()
  const token = params.get('token')?.trim() ?? ''
  const [linkText, setLinkText] = useState(token ? '' : brokenText)
  const banner = useFormBanner()
  const form = useForm<NewPasswordValues>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: '', password_confirmation: '' },
  })
  /** Runs `run` unless the link has no token; a link failure replaces the form with its text. */
  const submit = (run: () => Promise<void>, how: Attempt) => {
    if (token) return banner.attempt(form, run, { ...how, onLink: setLinkText })
  }
  return { token, linkText, banner, form, submit }
}
