import { useState } from 'react'

/**
 * One async action at a time: `run` ignores calls while one is pending and turns a failure
 * into `error`. On success `pending` stays set, since the caller usually closes or navigates.
 */
export function useAsyncAction(describe: (failure: unknown) => string) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  async function run(task: () => Promise<void>) {
    if (pending) return
    setPending(true)
    setError(null)
    try {
      await task()
    } catch (failure) {
      setError(describe(failure))
      setPending(false)
    }
  }
  return { pending, error, setError, setPending, run }
}
