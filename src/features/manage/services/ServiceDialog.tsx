import type { Personnel } from '@/api/types.ts'
import {
  useServiceDialog,
  type ServiceDialogInput,
  type ServiceDialogState,
  type ServiceForm,
} from '@/features/manage/services/useServiceDialog.ts'
import { BusyButton } from '@/ui/BusyButton.tsx'
import { Button } from '@/ui/Button.tsx'
import { Dialog } from '@/ui/Dialog.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { FormTextField } from '@/ui/FormFields.tsx'
import { SelectField } from '@/ui/SelectField.tsx'
import { Switch } from '@/ui/Switch.tsx'

type ServiceDialogProps = ServiceDialogInput & { onRetryPeople: () => void; onClose: () => void }

export function ServiceDialog(props: ServiceDialogProps) {
  const dialog = useServiceDialog(props)
  const pending = dialog.form.formState.isSubmitting
  return (
    <Dialog title={dialog.current ? 'Услуга' : 'Новая услуга'} pending={pending} onClose={props.onClose}>
      <form noValidate onSubmit={(event) => void dialog.form.handleSubmit(dialog.save)(event)}>
        {dialog.banner ? <ErrorMessage>{dialog.banner}</ErrorMessage> : null}
        {props.peopleError ? (
          <PeopleError text={props.peopleError} pending={pending} onRetry={props.onRetryPeople} />
        ) : null}
        <TextFields form={dialog.form} />
        <MasterSelect form={dialog.form} people={props.people} peoplePending={props.peoplePending} />
        <ActiveSwitch form={dialog.form} />
        <ServiceActions dialog={dialog} props={props} />
      </form>
    </Dialog>
  )
}

function TextFields({ form }: { form: ServiceForm }) {
  return (
    <>
      <FormTextField form={form} name="name" label="Название" autoComplete="off" />
      <FormTextField
        form={form}
        name="duration_minutes"
        label="Длительность, минуты"
        inputMode="numeric"
        autoComplete="off"
      />
      <FormTextField form={form} name="cost" label="Цена (бел. рубли)" inputMode="decimal" autoComplete="off" />
    </>
  )
}

function PeopleError({ text, pending, onRetry }: { text: string; pending: boolean; onRetry: () => void }) {
  return (
    <div className="manage__list">
      <ErrorMessage>{text}</ErrorMessage>
      <Button variant="normal" disabled={pending} onClick={onRetry}>
        Повторить
      </Button>
    </div>
  )
}

/** Loaded masters as options; a chosen master that is not among them still shows. */
function masterOptions(people: readonly Personnel[], selectedId: string): { value: string; label: string }[] {
  const options = people.map((person) => ({ value: person.id, label: person.name || 'Мастер' }))
  if (selectedId && !options.some((option) => option.value === selectedId)) {
    options.unshift({ value: selectedId, label: 'Выбранный мастер' })
  }
  return options
}

function masterHint(peoplePending: boolean, count: number): string | undefined {
  if (peoplePending) return undefined
  return count === 0 ? 'Мастеров пока нет, поэтому услугу нельзя сохранить.' : 'У услуги один мастер.'
}

type MasterSelectProps = { form: ServiceForm; people: Personnel[]; peoplePending: boolean }

function MasterSelect({ form, people, peoplePending }: MasterSelectProps) {
  const options = masterOptions(people, form.watch('personnel_id'))
  return (
    <SelectField
      label="Мастер"
      placeholder={peoplePending ? 'Загружаем мастеров' : 'Выберите мастера'}
      options={options}
      disabled={form.formState.isSubmitting || peoplePending || options.length === 0}
      hint={masterHint(peoplePending, options.length)}
      error={form.formState.errors.personnel_id?.message}
      {...form.register('personnel_id')}
    />
  )
}

function ActiveSwitch({ form }: { form: ServiceForm }) {
  const active = form.watch('active')
  return (
    <>
      <Switch
        label="Активна"
        checked={active}
        disabled={form.formState.isSubmitting}
        onCheckedChange={(checked) => form.setValue('active', checked, { shouldDirty: true })}
      />
      {active ? null : <p className="field__hint">Выключенная услуга пропадает с витрины и из записи.</p>}
    </>
  )
}

function ServiceActions({ dialog, props }: { dialog: ServiceDialogState; props: ServiceDialogProps }) {
  const pending = dialog.form.formState.isSubmitting
  const blocked = pending || props.peoplePending || Boolean(props.peopleError) || !props.organizationId
  return (
    <div className="dialog__actions">
      <BusyButton variant="primary" type="submit" pending={pending} disabled={blocked} busyLabel="Сохраняем…">
        {dialog.current ? 'Сохранить' : 'Добавить'}
      </BusyButton>
      <Button variant="quiet" disabled={pending} onClick={props.onClose}>
        Отмена
      </Button>
    </div>
  )
}
