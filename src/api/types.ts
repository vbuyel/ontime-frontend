export type Role = 'admin' | 'staff' | 'customer'

export type User = {
  id: string
  email: string
  organization_id: string | null
  role: Role
  customer_id: string | null
  personnel_id: string | null
  is_active: boolean
  created_at: string
}

export type TokenPair = {
  access_token: string
  refresh_token: string
  token_type: 'bearer'
}

export type DetailMessage = {
  detail: string
}

export type Address = {
  country: string
  region: string | null
  city: string | null
  street: string | null
  building: string | null
  apartment: string | null
  postal_code: string | null
  /** Present on responses; omit on write so the server builds it. */
  formatted?: string
}

export type LegalForm = 'individual' | 'legal_entity'

export type BusinessRegisterRequest = {
  organization_name: string
  timezone: string
  email: string
  password: string
  legal_form: LegalForm
  unp: string
  /** `YYYY-MM-DD`. */
  registration_date: string
  /** Required for a legal entity; omitted for an individual entrepreneur. */
  legal_address?: Address
  address: Address
}

export type CustomerRegisterRequest = {
  first_name: string
  last_name: string
  phone: string
  email: string
  password: string
}

export type AcceptInvitationRequest = {
  token: string
  password: string
}

export type LoginRequest = {
  email: string
  password: string
}

export type RefreshRequest = {
  refresh_token: string
}

export type ForgotPasswordRequest = {
  email: string
}

export type ResetPasswordRequest = {
  token: string
  new_password: string
}

export type AccountUpdate = {
  current_password: string
  email?: string
  new_password?: string
}

export type EmailConfirmRequest = {
  token: string
}

export type SlotStep = 5 | 10 | 15 | 20 | 30 | 60

export type Organization = {
  id: string
  name: string
  timezone: string
  slot_step_minutes: SlotStep
  min_lead_minutes: number
  address: Address | null
  legal_form: LegalForm | null
  unp: string | null
  /** `YYYY-MM-DD`. */
  registration_date: string | null
  legal_address: Address | null
}

export type OrganizationPatch = {
  name?: string
  timezone?: string
  slot_step_minutes?: SlotStep
  min_lead_minutes?: number
  address?: Address | null
}

export type OrganizationSettingsPatch = {
  slot_step_minutes?: SlotStep
  min_lead_minutes?: number
}

export type Invitation = {
  id: string
  organization_id: string
  email: string
  personnel_id: string
  expires_at: string
}

export type InvitationRequest = {
  email: string
  personnel_id: string
}

export type Service = {
  id: string
  organization_id: string
  name: string
  duration_minutes: number
  cost: number
  currency: string
  version: number
  active: boolean
}

export type ServiceCreateRequest = {
  organization_id: string
  name: string
  duration_minutes?: number
  cost?: number
  currency?: string
}

export type ServicePatch = {
  name?: string
  duration_minutes?: number
  cost?: number
  active?: boolean
}

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6

export type Personnel = {
  id: string
  organization_id: string
  name: string
  service_ids: string[]
  work_start: string
  work_end: string
  bio: string
  /** Shown to the organization's admin only; `null` for everybody else. */
  email?: string | null
  rating_avg: number
  rating_count: number
}

export type PersonnelCreateRequest = {
  organization_id: string
  name: string
  service_ids: string[]
  work_start?: string
  work_end?: string
  email?: string | null
}

export type PersonnelPatch = {
  name?: string
  bio?: string
  /** `null` removes the e-mail. */
  email?: string | null
}

export type WorkingHoursEntry = {
  weekday: Weekday
  work_start: string
  work_end: string
}

export type WorkingHours = WorkingHoursEntry & {
  id: string
}

export type ScheduleException = {
  id: string
  personnel_id: string
  day: string
  unavailable: boolean
  work_start: string | null
  work_end: string | null
}

export type ScheduleExceptionRequest = {
  day: string
  unavailable?: boolean
  work_start?: string | null
  work_end?: string | null
}

export type ImageContentType = 'image/jpeg' | 'image/png'

export type PresignedUpload = {
  url: string
  fields: Record<string, string>
}

export type UploadTarget = {
  storage_key: string
  upload: PresignedUpload
  expires_in: number
}

export type PortfolioItem = {
  id: string
  position: number
  description: string
  url: string
}

export type PortfolioConfirmRequest = {
  storage_key: string
  description?: string
}

export type PortfolioPatch = {
  description?: string
  position?: number
}

export type PublicReview = {
  id: string
  rating: number
  comment: string | null
  author: string | null
  created_at: string
}

export type Customer = {
  id: string
  first_name: string
  last_name: string
  phone: string
  email: string | null
}

export type CustomerCreateRequest = {
  first_name: string
  last_name: string
  phone: string
  email?: string | null
}

export type CustomerPatch = {
  first_name?: string
  last_name?: string
  phone?: string
  email?: string | null
}

export type Slot = {
  personnel_id: string
  start: string
  end: string
}

export type SlotWatchStatus = 'active' | 'notified' | 'cancelled' | 'expired'

/** "Tell me when this time is free": a wanted date and time that was busy. */
export type SlotWatch = {
  id: string
  service_id: string
  personnel_id: string | null
  window_start: string
  window_end: string
  status: SlotWatchStatus
  created_at: string
  notified_at: string | null
}

export type SlotWatchCreateRequest = {
  service_id: string
  personnel_id: string | null
  window_start: string
  window_end: string
}

export type BookingStatus = 'held' | 'confirmed' | 'completed' | 'cancelled' | 'no_show' | 'expired'

export type PaymentType = 'on_site' | 'prepaid'

export type CancelledBy = 'customer' | 'business' | 'system'

/** Decimal string as returned by the API. Do not convert it. */
export type Money = string

export type Payment = {
  intent_type: 'payment_intent' | 'setup_intent'
  client_secret: string
}

export type Booking = {
  id: string
  organization_id: string
  customer_id: string
  service_id: string
  personnel_id: string
  start: string
  end: string
  payment_type: PaymentType
  remember_card: boolean
  status: BookingStatus
  held_until: string | null
  /** Same instant as `held_until`, for the admin clock in Europe/Moscow. */
  confirm_until_msk: string | null
  cancelled_at: string | null
  cancelled_by: CancelledBy | null
  cancellation_reason: string | null
  service_amount: Money | null
  platform_fee_amount: Money | null
  total_amount: Money | null
  /** Service currency, snapshotted on the booking. */
  currency: string | null
  payment_status: string
}

export type BookingCreated = Booking & {
  payment: Payment | null
}

export type BookingCreateRequest = {
  customer_id: string
  service_id: string
  personnel_id: string
  start: string
  payment_type: PaymentType
  remember_card?: boolean
}

export type BookingCancelRequest = {
  reason?: string
}

export type ReviewStatus = 'published' | 'hidden'

export type Review = {
  id: string
  booking_id: string
  personnel_id: string
  rating: number
  comment: string | null
  status: ReviewStatus
  created_at: string
}

export type ReviewRequest = {
  rating: number
  comment?: string
}

export type Notification = {
  id: string
  booking_id: string | null
  organization_id: string | null
  kind: string
  channel: string
  status: string
  created_at: string
}

export type NotificationPreferences = {
  email_enabled: boolean
  telegram_enabled: boolean
  telegram_linked: boolean
  /** Minutes before a visit to be reminded at (1 to 3 of the REMINDER_CHOICES). */
  reminder_leads: number[]
}

export type NotificationPreferencesRequest = {
  email_enabled: boolean
  telegram_enabled: boolean
  reminder_leads?: number[]
}

export type TelegramLink = {
  deep_link: string
  expires_in: string
}

export type CalendarEvent = {
  id: string
  booking_id: string
  organization_id: string | null
  action: string
  synced_at: string
}

export type GoogleCalendarStatus = {
  /** False when GOOGLE_CLIENT_ID / SECRET / TOKEN_ENCRYPTION_KEY are missing on the API. */
  configured?: boolean
  connected: boolean
  scope: 'business' | 'personal'
}

export type UrlResponse = {
  url: string
}

export type AuditEntry = {
  id: string
  event: string
  data: Record<string, unknown>
  occurred_at: string
  organization_id: string | null
}

export type DashboardStats = {
  today_bookings: number
  monthly_revenue: Money
  currency: string
  new_customers: number
  occupancy_rate: number
}

export type ServiceRevenue = {
  service_id: string
  service_name: string
  bookings: number
  revenue: Money
}

export type DayRevenue = {
  date: string
  bookings: number
  revenue: Money
}

export type RevenueReport = {
  month: string
  total_revenue: Money
  currency: string
  breakdown_by_service: ServiceRevenue[]
  breakdown_by_day: DayRevenue[]
}

export type BookingsReport = {
  from_date: string
  to_date: string
  total_bookings: number
  held_bookings: number
  confirmed_bookings: number
  completed_bookings: number
  cancelled_bookings: number
  no_show_bookings: number
  expired_bookings: number
}

export type SubscriptionStatus = 'trialing' | 'active' | 'past_due' | 'unpaid' | 'canceled'

export type Subscription = {
  organization_id: string
  status: SubscriptionStatus
  tier: string
  included_personnel: number
  personnel_count: number
  trial_end: string | null
  current_period_end: string | null
  is_overdue: boolean
  days_overdue: number
  penalty_percentage: number
  penalty_amount: Money
  total_due_amount: Money
  days_until_data_deletion: number | null
  /**
   * Monthly quote from `GET /billing/subscription`. Shown only when the response includes them.
   * The screen does not multiply rates or fill these in.
   */
  currency?: string
  base_amount?: Money
  personnel_unit_amount?: Money
  personnel_amount?: Money
  service_count?: number
  service_unit_amount?: Money
  service_amount?: Money
  monthly_amount?: Money
  /**
   * The fixed plan. `personnel_count` / `service_count` above are its limits (what is billed);
   * these are what is in use and when the plan may change (once per subscription month).
   */
  plan_chosen?: boolean
  used_personnel?: number
  used_services?: number
  plan_change_available?: boolean
  next_plan_change_at?: string | null
}

export type PlanRequest = {
  personnel: number
  services: number
}

export type Invoice = {
  id: string
  billing_period: string
  base_amount: Money
  penalty_percentage: number
  penalty_amount: Money
  total_amount: Money
  currency: string
  status: string
  due_date: string | null
  paid_at: string | null
  hosted_invoice_url: string | null
}

export type ConnectStatus = {
  connected: boolean
  charges_enabled: boolean
  payouts_enabled: boolean
}

export type AiSubscription = {
  active: boolean
  /** Decimal string. Shown as returned; the screen does not substitute another price. */
  price_amount: Money
  currency: string
  monthly_quota: number
  used_this_month: number
  daily_quota: number
  used_today: number
  capacity_available: boolean
}

export type GenerationStatus = 'queued' | 'running' | 'succeeded' | 'failed'

export type Generation = {
  id: string
  status: GenerationStatus
  prompt: string
  result_url: string | null
  error: string | null
  created_at: string
}

/** A part of the photo a request may be about (the API's closed list). */
export type AiElement = 'hairstyle' | 'hair_color' | 'beard' | 'brows' | 'lashes' | 'makeup' | 'nails'

export type GenerationReference = {
  storage_key: string
  /** The only elements copied from this photo (at least one). */
  take: AiElement[]
}

export type GenerationRequest = {
  prompt: string
  service_id?: string | null
  /** Without it the request is plain text-to-image. */
  source_storage_key?: string | null
  /** Extra photos (up to 3); the source photo stays the base. Need `source_storage_key`. */
  references?: GenerationReference[]
  /** What the words are about; the rest of the photo is then kept as it is. */
  elements?: AiElement[]
  /** Required when a photo is sent. */
  consent_photo_processing?: boolean
}

export type SplitReceiver = {
  receiver_id: string
  receiver_type: 'salon' | 'platform'
  amount: Money
  fee: Money
  fee_payer: boolean
  description: string
}

export type PaymentBreakdown = {
  scenario: PaymentType
  currency: string
  service_amount: Money
  platform_fee_amount: Money
  total_online_amount: Money
  on_site_amount: Money
  acquiring_rate: Money
  acquiring_fee_total: Money
  platform_gross: Money
  platform_net: Money
  salon_online_amount: Money
  salon_on_site_amount: Money
  salon_total_received: Money
  receivers: SplitReceiver[]
  hold_description: string
  capture_description: string
  void_description: string
}

export type PricingManifest = {
  organization: {
    currency: string
    base_amount: Money
    personnel_unit_amount: Money
    service_unit_amount: Money
    trial_days: number
    overdue_deletion_days: number
  }
  client: {
    service_payment_scenarios: {
      scenario_a: {
        code: string
        title: string
        hold_online: string
        charged_online: string
        paid_at_salon: string
        acquiring_rate: string
      }
      scenario_b: {
        code: string
        title: string
        hold_online: string
        charged_online: string
        paid_at_salon: string
        acquiring_rate: string
        split_rules: {
          receiver_salon: string
          receiver_platform: string
        }
      }
    }
    platform_fee: {
      currency: string
      rate: string
      floor: string
    }
    ai_result: {
      currency: string
      amount: Money
      monthly_quota: number
      daily_quota: number
    }
  }
}

