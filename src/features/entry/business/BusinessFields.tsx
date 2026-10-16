import type { UseFormReturn } from 'react-hook-form'
import { todayIso, type BusinessValues } from '@/features/entry/form.ts'
import { EmailField } from '@/features/entry/EmailField.tsx'
import { PasswordFields } from '@/features/entry/PasswordFields.tsx'
import { FormTextField } from '@/ui/FormFields.tsx'
import { SelectField } from '@/ui/SelectField.tsx'

type BusinessForm = UseFormReturn<BusinessValues>

type Zones = readonly { value: string; label: string }[]

/** How one address fieldset names its fields and what the browser may autofill. */
type AddressSpec = {
  legend: string
  fields: { country: AddressName; city: AddressName; street: AddressName; building: AddressName }
  autoComplete: { country: string; city: string; street: string }
}

type AddressName = keyof BusinessValues

const LEGAL_ADDRESS: AddressSpec = {
  legend: 'Юридический адрес',
  fields: { country: 'legal_country', city: 'legal_city', street: 'legal_street', building: 'legal_building' },
  autoComplete: { country: 'off', city: 'off', street: 'off' },
}

const ACTUAL_ADDRESS: AddressSpec = {
  legend: 'Фактический адрес',
  fields: { country: 'country', city: 'city', street: 'street', building: 'building' },
  autoComplete: { country: 'country', city: 'address-level2', street: 'street-address' },
}

const COUNTRY_INPUT = {
  label: 'Страна',
  autoCapitalize: 'characters',
  spellCheck: false,
  hint: 'Код страны ISO, например BY',
} as const

function AddressFieldset({ form, spec }: { form: BusinessForm; spec: AddressSpec }) {
  const { fields, autoComplete } = spec
  return (
    <fieldset className="entry__group" disabled={form.formState.isSubmitting}>
      <legend className="entry__legend">{spec.legend}</legend>
      <FormTextField form={form} name={fields.country} autoComplete={autoComplete.country} {...COUNTRY_INPUT} />
      <FormTextField form={form} name={fields.city} label="Город" autoComplete={autoComplete.city} />
      <FormTextField form={form} name={fields.street} label="Улица / Проспект" autoComplete={autoComplete.street} />
      <FormTextField form={form} name={fields.building} label="Дом" autoComplete="off" />
    </fieldset>
  )
}

function RequisitesFieldset({ form }: { form: BusinessForm }) {
  return (
    <fieldset className="entry__group" disabled={form.formState.isSubmitting}>
      <legend className="entry__legend">Реквизиты</legend>
      <FormTextField
        form={form}
        name="unp"
        label="УНП"
        inputMode="numeric"
        autoComplete="off"
        maxLength={9}
        hint="9 цифр"
      />
      <FormTextField form={form} name="registration_date" label="Дата регистрации" type="date" max={todayIso()} />
    </fieldset>
  )
}

export function BusinessFields({ form, zones, legal }: { form: BusinessForm; zones: Zones; legal: boolean }) {
  return (
    <>
      <FormTextField form={form} name="organization_name" label="Название" autoComplete="organization" autoFocus />
      <SelectField
        label="Часовой пояс"
        options={zones}
        hint="Время организации показывается в этом поясе"
        disabled={form.formState.isSubmitting}
        error={form.formState.errors.timezone?.message}
        {...form.register('timezone')}
      />
      <RequisitesFieldset form={form} />
      {legal ? <AddressFieldset form={form} spec={LEGAL_ADDRESS} /> : null}
      <AddressFieldset form={form} spec={ACTUAL_ADDRESS} />
      <EmailField form={form} />
      <PasswordFields form={form} />
    </>
  )
}
