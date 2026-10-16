import { useNavigate } from 'react-router'
import type { Role } from '@/api/types.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'

/**
 * Signs the new account in and opens its first page; `onFailed` runs when that does not work
 * (the account exists, so the user is asked to sign in by hand).
 */
export function useSignInAfter(onFailed: () => void) {
  const auth = useAuth()
  const navigate = useNavigate()
  return async (email: string, password: string, firstPage: (role: Role) => string) => {
    try {
      const signedIn = await auth.login(email, password)
      navigate(firstPage(signedIn.role), { replace: true })
    } catch {
      onFailed()
    }
  }
}
