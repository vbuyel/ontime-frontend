import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { authApi } from '@/api/auth.ts'
import type { LegalForm } from '@/api/types.ts'
import { zodResolver } from '@/auth/zodResolver.ts'
import { browserTimeZone, businessSchema, timeZoneOptions, type BusinessValues } from '@/features/entry/form.ts'
import { useFormBanner } from '@/features/entry/useFormBanner.ts'
import { useSignInAfter } from '@/features/entry/useSignInAfter.ts'
import { addressFieldAliases, buildAddress, emptyAddressValues } from '@/features/settings/addressForm.ts'

/** Map nested API validation paths for both addresses onto flat form fields. */
const fieldAliases: Record<string, string> = {
  ...addressFieldAliases,
  address: 'city',
  'legal_address.country': 'legal_country',
  'legal_address.city': 'legal_city',
  'legal_address.street': 'legal_street',
  'legal_address.building': 'legal_building',
  'legal_address.formatted': 'legal_street',
  legal_address: 'legal_city',
}

function defaultValues(zone: string): BusinessValues {
  return {
    organization_name: '',
    unp: '',
    registration_date: '',
    legal_country: 'BY',
    legal_city: '',
    legal_street: '',
    legal_building: '',
    timezone: zone,
    email: '',
    password: '',
    password_confirmation: '',
    ...emptyAddressValues(),
  }
}

function legalAddressOf(values: BusinessValues) {
  return buildAddress({
    country: values.legal_country,
    city: values.legal_city,
    street: values.legal_street,
    building: values.legal_building,
  })
}

/** The request body, or null while an address the form needs is incomplete. */
function registerBody(values: BusinessValues, legalForm: LegalForm) {
  const address = buildAddress(values)
  const legalAddress = legalForm === 'legal_entity' ? legalAddressOf(values) : undefined
  if (!address || (legalForm === 'legal_entity' && !legalAddress)) return null
  return {
    organization_name: values.organization_name,
    timezone: values.timezone,
    email: values.email,
    password: values.password,
    legal_form: legalForm,
    unp: values.unp,
    registration_date: values.registration_date,
    ...(legalAddress ? { legal_address: legalAddress } : {}),
    address,
  }
}

function useBusinessForm(legalForm: LegalForm) {
  const zone = useMemo(() => browserTimeZone(), [])
  const zones = useMemo(() => timeZoneOptions(zone), [zone])
  const form = useForm<BusinessValues>({
    resolver: zodResolver(businessSchema(legalForm)),
    defaultValues: defaultValues(zone),
  })
  return { form, zones }
}

export function useBusinessRegister(legalForm: LegalForm) {
  const [created, setCreated] = useState(false)
  const banner = useFormBanner()
  const signIn = useSignInAfter(() => setCreated(true))
  const { form, zones } = useBusinessForm(legalForm)
  async function register(values: BusinessValues) {
    const body = registerBody(values, legalForm)
    if (!body) return
    const createdUser = await authApi.registerBusiness(body)
    await signIn(createdUser.email, values.password, () => '/manage')
  }
  const onSubmit = (values: BusinessValues) => banner.attempt(form, () => register(values), { aliases: fieldAliases })
  return { banner, form, zones, created, onSubmit }
}

export type BusinessRegisterState = ReturnType<typeof useBusinessRegister>
