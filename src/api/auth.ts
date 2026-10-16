import { ApiResource } from '@/api/base/ApiResource.ts'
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

export class AuthApi extends ApiResource {
  protected readonly basePath = '/auth'

  registerBusiness(body: BusinessRegisterRequest, options?: RequestOptions): Promise<User> {
    return this.post<User>(this.path('register', 'business'), body, options)
  }

  registerCustomer(body: CustomerRegisterRequest, options?: RequestOptions): Promise<User> {
    return this.post<User>(this.path('register', 'customer'), body, options)
  }

  acceptInvitation(body: AcceptInvitationRequest, options?: RequestOptions): Promise<User> {
    return this.post<User>(this.path('accept-invitation'), body, options)
  }

  login(body: LoginRequest, options?: RequestOptions): Promise<TokenPair> {
    return this.post<TokenPair>(this.path('login'), body, options)
  }

  refreshSession(body: RefreshRequest, options?: RequestOptions): Promise<TokenPair> {
    return this.post<TokenPair>(this.path('refresh'), body, options)
  }

  forgotPassword(body: ForgotPasswordRequest, options?: RequestOptions): Promise<DetailMessage> {
    return this.post<DetailMessage>(this.path('forgot-password'), body, options)
  }

  resetPassword(body: ResetPasswordRequest, options?: RequestOptions): Promise<DetailMessage> {
    return this.post<DetailMessage>(this.path('reset-password'), body, options)
  }

  me(options?: RequestOptions): Promise<User> {
    return this.get<User>(this.path('me'), { auth: true, ...options })
  }

  /** Sends `current_password` plus whichever of email or new password was provided. */
  updateMe(changes: AccountUpdate, options?: RequestOptions): Promise<User | undefined> {
    const hasChange = changes.email !== undefined || changes.new_password !== undefined
    return this.patch<User>(
      this.path('me'),
      {
        current_password: hasChange ? changes.current_password : undefined,
        email: changes.email,
        new_password: changes.new_password,
      },
      options,
    )
  }

  confirmEmail(body: EmailConfirmRequest, options?: RequestOptions): Promise<User> {
    return this.post<User>(this.path('me', 'email', 'confirm'), body, options)
  }

  logout(refreshToken: string, options?: RequestOptions): Promise<void> {
    return this.delete(this.path('sessions', 'current'), { ...options, body: { refresh_token: refreshToken } })
  }

  logoutAll(options?: RequestOptions): Promise<void> {
    return this.post<void>(this.path('sessions', 'revoke-all'), undefined, { auth: true, ...options })
  }

  deleteAccount(options?: RequestOptions): Promise<void> {
    return this.delete(this.path('me'), options)
  }
}

export const authApi = new AuthApi()
