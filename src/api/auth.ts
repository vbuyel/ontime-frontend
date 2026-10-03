import { patch, request } from '@/api/http.ts'
import type { RequestOptions } from '@/api/http.ts'
import type {
  AcceptInvitationRequest,
  AccountUpdate,
  BusinessRegisterRequest,
  CustomerRegisterRequest,
  DetailMessage,
  EmailConfirmRequest,
  ForgotPasswordRequest,
  LoginRequest,
  RefreshRequest,
  ResetPasswordRequest,
  TokenPair,
  User,
} from '@/api/types.ts'

export function registerBusiness(body: BusinessRegisterRequest, options?: RequestOptions): Promise<User> {
  return request<User>('POST', '/auth/register/business', { ...options, body })
}

export function registerCustomer(body: CustomerRegisterRequest, options?: RequestOptions): Promise<User> {
  return request<User>('POST', '/auth/register/customer', { ...options, body })
}

export function acceptInvitation(body: AcceptInvitationRequest, options?: RequestOptions): Promise<User> {
  return request<User>('POST', '/auth/accept-invitation', { ...options, body })
}

export function login(body: LoginRequest, options?: RequestOptions): Promise<TokenPair> {
  return request<TokenPair>('POST', '/auth/login', { ...options, body })
}

export function refreshSession(body: RefreshRequest, options?: RequestOptions): Promise<TokenPair> {
  return request<TokenPair>('POST', '/auth/refresh', { ...options, body })
}

export function forgotPassword(body: ForgotPasswordRequest, options?: RequestOptions): Promise<DetailMessage> {
  return request<DetailMessage>('POST', '/auth/forgot-password', { ...options, body })
}

export function resetPassword(body: ResetPasswordRequest, options?: RequestOptions): Promise<DetailMessage> {
  return request<DetailMessage>('POST', '/auth/reset-password', { ...options, body })
}

export function me(options?: RequestOptions): Promise<User> {
  return request<User>('GET', '/auth/me', { auth: true, ...options })
}

/** Sends `current_password` plus whichever of email or new password was provided. */
export function updateMe(changes: AccountUpdate, options?: RequestOptions): Promise<User | undefined> {
  const hasChange = changes.email !== undefined || changes.new_password !== undefined
  return patch<User>(
    '/auth/me',
    {
      current_password: hasChange ? changes.current_password : undefined,
      email: changes.email,
      new_password: changes.new_password,
    },
    options,
  )
}

export function confirmEmail(body: EmailConfirmRequest, options?: RequestOptions): Promise<User> {
  return request<User>('POST', '/auth/me/email/confirm', { ...options, body })
}

export function logout(refreshToken: string, options?: RequestOptions): Promise<void> {
  return request<void>('DELETE', '/auth/sessions/current', {
    ...options,
    body: { refresh_token: refreshToken },
  })
}

export function logoutAll(options?: RequestOptions): Promise<void> {
  return request<void>('POST', '/auth/sessions/revoke-all', { auth: true, ...options })
}

export function deleteAccount(options?: RequestOptions): Promise<void> {
  return request<void>('DELETE', '/auth/me', options)
}
