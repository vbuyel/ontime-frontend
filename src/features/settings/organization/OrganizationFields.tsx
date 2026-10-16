import { slotStepOptions } from '@/features/settings/copy.ts'
import type { OrganizationForm } from '@/features/settings/organization/useOrganizationForm.ts'
import { FormTextField } from '@/ui/FormFields.tsx'
import { SelectField } from '@/ui/SelectField.tsx'

type FieldsProps = { form: OrganizationForm; busy: boolean }

type Options = readonly { value: string; label: string }[]

export function ScheduleFields({ form, busy, zones }: FieldsProps & { zones: Options }) {
  return (
    <>
      <FormTextField form={form} name="name" label="Название" autoComplete="organization" disabled={busy} />
      <ScheduleSelects form={form} busy={busy} zones={zones} />
      <FormTextField
        form={form}
        name="min_lead_minutes"
        label="Минимальный зазор"
        inputMode="numeric"
        autoComplete="off"
        hint="Минуты до начала, раньше которых слот не предлагается."
        disabled={busy}
      />
    </>
  )
}

function ScheduleSelects({ form, busy, zones }: FieldsProps & { zones: Options }) {
  return (
    <>
      <SelectField
        label="Часовой пояс"
        options={zones}
        hint="Время организации показывается в этом поясе"
        disabled={busy}
        error={form.formState.errors.timezone?.message}
        {...form.register('timezone')}
      />
      <SlotStepSelect form={form} busy={busy} />
    </>
  )
}

function SlotStepSelect({ form, busy }: FieldsProps) {
  return (
    <SelectField
      label="Шаг слота"
      options={slotStepOptions}
      hint="Сетка записи строится с этим шагом: 5, 10, 15, 20, 30 или 60 минут."
      disabled={busy}
      error={form.formState.errors.slot_step_minutes?.message}
      {...form.register('slot_step_minutes')}
    />
  )
}

/** The address is optional; clearing every field removes it. */
export function AddressFields({ form, busy }: FieldsProps) {
  return (
    <>
      <FormTextField
        form={form}
        name="country"
        label="Страна"
        autoComplete="country"
        autoCapitalize="characters"
        spellCheck={false}
        hint="Адрес необязателен: страна, город, улица / проспект, дом. Очистите поля, чтобы удалить адрес"
        disabled={busy}
      />
      <FormTextField form={form} name="city" label="Город" autoComplete="address-level2" disabled={busy} />
      <FormTextField form={form} name="street" label="Улица / Проспект" autoComplete="street-address" disabled={busy} />
      <FormTextField form={form} name="building" label="Дом" autoComplete="off" disabled={busy} />
    </>
  )
}
