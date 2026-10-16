import { useState, type Dispatch, type SetStateAction } from 'react'
import type { FieldValues, UseFormReturn } from 'react-hook-form'
import {
  applyFieldNotice,
  bannerFrom,
  readFormFailure,
  useCountdown,
  type Banner,
  type FormFailure,
} from '@/features/entry/form.ts'

type SetBanner = Dispatch<SetStateAction<Banner | null>>

type Aliases = Record<string, string>

export type Attempt = {
  aliases?: Aliases
  token?: 'invitation' | 'reset'
  onLink?: (text: string) => void
}

const REQUEST_FAILED = 'Запрос не выполнен'

/** Puts a failure into the form's fields or its banner. `linkFallback` stands in for a link failure. */
function failureShower(setBanner: SetBanner, linkFallback: string | null) {
  return function showFailure<T extends FieldValues>(failure: FormFailure, form: UseFormReturn<T>, aliases?: Aliases) {
    if (failure.kind === 'fields') {
      const assigned = applyFieldNotice(form, failure.fields, aliases)
      if (!assigned) setBanner({ kind: 'text', text: REQUEST_FAILED })
      return
    }
    const fallback: Banner | null = linkFallback === null ? null : { kind: 'text', text: linkFallback }
    setBanner(bannerFrom(failure) ?? fallback)
  }
}

type Show = ReturnType<typeof failureShower>

/** Runs a submit: skipped while rate-limited; any failure lands in the banner or the fields. */
function attemptRunner(paused: boolean, setBanner: SetBanner, show: Show) {
  return async function attempt<T extends FieldValues>(
    form: UseFormReturn<T>,
    run: () => Promise<void>,
    how: Attempt = {},
  ) {
    if (paused) return
    setBanner(null)
    try {
      await run()
    } catch (error) {
      const failure = readFormFailure(error, how.token)
      if (failure.kind === 'link' && how.onLink) how.onLink(failure.text)
      else show(failure, form, how.aliases)
    }
  }
}

/**
 * The banner above a form and its rate-limit countdown. `linkFallback` is shown for a
 * failure that has no banner of its own (a link failure); null shows nothing.
 */
export function useFormBanner(linkFallback: string | null = null) {
  const [banner, setBanner] = useState<Banner | null>(null)
  const wait = useCountdown(banner?.kind === 'rate' ? banner.until : null)
  const showFailure = failureShower(setBanner, linkFallback)
  const attempt = attemptRunner(wait > 0, setBanner, showFailure)
  const showText = (text: string) => setBanner({ kind: 'text', text })
  return { banner, setBanner, wait, paused: wait > 0, showFailure, showText, attempt }
}

export type FormBannerState = ReturnType<typeof useFormBanner>
