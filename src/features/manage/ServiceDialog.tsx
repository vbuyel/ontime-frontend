import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useForm } from 'react-hook-form'
import { createService, deleteService, updateService } from '@/api/services.ts'
import type { Personnel, Service } from '@/api/types.ts'
import { zodResolver } from '@/auth/zodResolver.ts'
import { applyFieldNotice } from '@/features/entry/form.ts'
import {
  assignServiceToMaster,
  blankService,
  deleteServiceError,
  serviceCreateBody,
  servicePatch,
  serviceSaveFailure,
  serviceSchema,
  soleMasterId,
  valuesFromService,
  type ServiceFormValues,
} from '@/features/manage/serviceForm.ts'
import { Button } from '@/ui/Button.tsx'
import { Dialog } from '@/ui/Dialog.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { SelectField } from '@/ui/SelectField.tsx'
import { Switch } from '@/ui/Switch.tsx'
import { TextField } from '@/ui/TextField.tsx'

export function ServiceDialog({
  service,
  people,
  peoplePending,
  peopleError,
  organizationId,
  defaultCurrency,
  onRetryPeople,
  onClose,
  onSaved,
}: {
  service: Service | null
  people: Personnel[]
  peoplePending: boolean
  peopleError: string | null
  organizationId: string
  defaultCurrency: string
  onRetryPeople: () => void
  onClose: () => void
  onSaved: () => void
}) {
  const queryClient = useQueryClient()
  const [current, setCurrent] = useState<Service | null>(service)
  const [banner, setBanner] = useState<string | null>(null)
  const filledMaster = useRef(false)
  const form = useForm<ServiceFormValues>({
    resolver: zodResolver(serviceSchema),
    defaultValues: service ? valuesFromService(service, people) : blankService(defaultCurrency),
  })
  const pending = form.formState.isSubmitting
  const active = form.watch('active')
  const personnelId = form.watch('personnel_id')
  const options = masterOptions(people, personnelId)

  useEffect(() => {
    if (filledMaster.current || form.getValues('personnel_id')) {
      filledMaster.current = true
      return
    }
    const sole = current ? soleMasterId(current.id, people) : people.length === 1 ? people[0].id : ''
    if (!sole) return
    form.setValue('personnel_id', sole)
    filledMaster.current = true
  }, [current, form, people])

  function onFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void form.handleSubmit((values) => save(values))(event)
  }

  async function save(values: ServiceFormValues) {
    if (peoplePending || peopleError) return
    if (!organizationId) {
      setBanner('Организация не найдена')
      return
    }
    setBanner(null)
    let saved = current
    try {
      if (!saved) {
        saved = await createService(serviceCreateBody(organizationId, values), { auth: true })
        setCurrent(saved)
        publishCatalog(queryClient, saved.id)
      }
      const changes = servicePatch(saved, values)
      if (changes) {
        const updated = await updateService(saved.id, changes, { auth: true })
        saved = updated ?? { ...saved, ...changes }
        setCurrent(saved)
        publishCatalog(queryClient, saved.id)
      }
      if (values.personnel_id !== soleMasterId(saved.id, people)) {
        await assignServiceToMaster(saved.id, values.personnel_id)
        publishCatalog(queryClient, saved.id)
      }
      onSaved()
    } catch (error) {
      const failure = serviceSaveFailure(error)
      if (failure.kind === 'overlap') {
        form.setError('duration_minutes', { message: failure.text })
        return
      }
      if (failure.kind === 'fields' && applyFieldNotice(form, failure.fields)) return
      setBanner(failure.kind === 'fields' ? 'Проверьте поля формы' : failure.text)
    }
  }

  return (
    <Dialog title={current ? 'Услуга' : 'Новая услуга'} pending={pending} onClose={onClose}>
      <form noValidate onSubmit={onFormSubmit}>
        {banner ? <ErrorMessage>{banner}</ErrorMessage> : null}
        {peopleError ? (
          <div className="manage__list">
            <ErrorMessage>{peopleError}</ErrorMessage>
            <Button variant="normal" disabled={pending} onClick={onRetryPeople}>
              Повторить
            </Button>
          </div>
        ) : null}
        <TextField
          label="Название"
          autoComplete="off"
          disabled={pending}
          error={form.formState.errors.name?.message}
          {...form.register('name')}
        />
        <TextField
          label="Длительность, минуты"
          inputMode="numeric"
          autoComplete="off"
          disabled={pending}
          error={form.formState.errors.duration_minutes?.message}
          {...form.register('duration_minutes')}
        />
        <TextField
          label="Цена"
          inputMode="decimal"
          autoComplete="off"
          disabled={pending}
          hint="Сумма как в прайсе."
          error={form.formState.errors.cost?.message}
          {...form.register('cost')}
        />
        {current ? (
          <p className="field__hint">Валюта {current.currency}.</p>
        ) : (
          <TextField
            label="Валюта"
            autoComplete="off"
            maxLength={3}
            disabled={pending}
            hint="Три буквы. Валюту задают при создании."
            error={form.formState.errors.currency?.message}
            {...form.register('currency')}
          />
        )}
        <SelectField
          label="Мастер"
          placeholder={peoplePending ? 'Загружаем мастеров' : 'Выберите мастера'}
          options={options}
          disabled={pending || peoplePending || options.length === 0}
          hint={
            peoplePending
              ? undefined
              : options.length === 0
                ? 'Мастеров пока нет, поэтому услугу нельзя сохранить.'
                : 'У услуги один мастер.'
          }
          error={form.formState.errors.personnel_id?.message}
          {...form.register('personnel_id')}
        />
        <Switch
          label="Активна"
          checked={active}
          disabled={pending}
          onCheckedChange={(checked) => form.setValue('active', checked, { shouldDirty: true })}
        />
        {active ? null : <p className="field__hint">Выключенная услуга пропадает с витрины и из записи.</p>}
        <div className="dialog__actions">
          <Button
            variant="primary"
            type="submit"
            disabled={pending || peoplePending || Boolean(peopleError) || !organizationId}
            aria-busy={pending || undefined}
          >
            {pending ? 'Сохраняем…' : current ? 'Сохранить' : 'Добавить'}
          </Button>
          <Button variant="quiet" disabled={pending} onClick={onClose}>
            Отмена
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

export function DeleteServiceDialog({
  service,
  onClose,
  onDeleted,
}: {
  service: Service
  onClose: () => void
  onDeleted: () => void
}) {
  const queryClient = useQueryClient()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function remove() {
    if (pending) return
    setPending(true)
    setError(null)
    try {
      await deleteService(service.id, { auth: true })
      publishCatalog(queryClient, service.id)
      onDeleted()
    } catch (failure) {
      setError(deleteServiceError(failure))
      setPending(false)
    }
  }

  return (
    <Dialog title="Удалить услугу" pending={pending} onClose={onClose}>
      <div className="manage__list">
        <p className="manage__note">
          Новая запись на «{service.name}» прекратится. Прошедшие визиты с этой услугой останутся.
        </p>
        {error ? <ErrorMessage>{error}</ErrorMessage> : null}
        <div className="dialog__actions">
          <Button variant="danger" disabled={pending} aria-busy={pending || undefined} onClick={() => void remove()}>
            {pending ? 'Удаляем…' : 'Удалить'}
          </Button>
          <Button variant="quiet" disabled={pending} onClick={onClose}>
            Отмена
          </Button>
        </div>
      </div>
    </Dialog>
  )
}

function masterOptions(people: readonly Personnel[], selectedId: string): { value: string; label: string }[] {
  const options = people.map((person) => ({ value: person.id, label: person.name || 'Мастер' }))
  if (selectedId && !options.some((option) => option.value === selectedId)) {
    options.unshift({ value: selectedId, label: 'Выбранный мастер' })
  }
  return options
}

function publishCatalog(queryClient: ReturnType<typeof useQueryClient>, serviceId: string) {
  void queryClient.invalidateQueries({ queryKey: ['services'] })
  void queryClient.invalidateQueries({ queryKey: ['personnel'] })
  void queryClient.invalidateQueries({ queryKey: ['storefront', 'services'] })
  void queryClient.invalidateQueries({ queryKey: ['booking', 'services'] })
  void queryClient.invalidateQueries({ queryKey: ['service', serviceId] })
}
