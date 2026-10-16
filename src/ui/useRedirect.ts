import { isHttpUrl } from '@/api/url.ts'
import { useAsyncAction } from '@/ui/useAsyncAction.ts'

class BadRedirectUrl extends Error {}

type RedirectOptions = {
  /** Asks the API for the page to leave for (checkout, card setup, onboarding). */
  request: () => Promise<{ url: string }>
  describe: (error: unknown) => string
  /** Shown when the API answers with something that is not an http(s) address. */
  badUrlText: string
}

/** Leaves for an external page; stays pending while the browser navigates away. */
export function useRedirect({ request, describe, badUrlText }: RedirectOptions) {
  const action = useAsyncAction((error) => (error instanceof BadRedirectUrl ? badUrlText : describe(error)))
  const open = () =>
    action.run(async () => {
      const { url } = await request()
      if (!isHttpUrl(url)) throw new BadRedirectUrl()
      window.location.assign(url)
    })
  return { pending: action.pending, error: action.error, open }
}
