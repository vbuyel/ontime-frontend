import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { personnelApi } from '@/api/personnel.ts'
import { zodResolver } from '@/auth/zodResolver.ts'
import { applyFieldNotice } from '@/features/entry/form.ts'
import {
  exceptionBody,
  exceptionSchema,
  teamSaveFailure,
  type ExceptionValues,
} from '@/features/manage/teamForm.ts'
import { BusyButton } from '@/ui/BusyButton.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { FormTextField } from '@/ui/FormFields.tsx'
import { useGuardedSubmit } from '@/ui/useGuardedSubmit.ts'

const EMPTY_EXCEPTION: ExceptionValues = { day: '', unavailable: true, work_start: '', work_end: '' }

function useExceptionForm() {
  return useForm<ExceptionValues>({
    resolver: zodResolver(exceptionSchema),
    defaultValues: EMPTY_EXCEPTION,
  })
}

type ExceptionForm = ReturnType<typeof useExceptionForm>

function useSaveException(
  personnelId: string,
  form: ExceptionForm,
  onSaved: () => Promise<void>,
  setBanner: (text: string | null) => void,
) {
  return async (values: ExceptionValues) => {
    setBanner(null)
    try {
      await personnelApi.createScheduleException(personnelId, exceptionBody(values), { auth: true })
      form.reset({ ...EMPTY_EXCEPTION })
      await onSaved()
    } catch (error) {
      const failure = teamSaveFailure(error, true)
      if (failure.kind === 'fields' && applyFieldNotice(form, failure.fields)) return
      setBanner(failure.kind === 'fields' ? 'Проверьте поля' : failure.text)
    }
  }
}

type ExceptionCreateProps = { personnelId: string; onSaved: () => Promise<void> }

export function ExceptionCreate({ personnelId, onSaved }: ExceptionCreateProps) {
  const [banner, setBanner] = useState<string | null>(null)
  const form = useExceptionForm()
  const onSubmit = useGuardedSubmit(form, useSaveException(personnelId, form, onSaved, setBanner))
  return (
    <form className="manage__form" noValidate onSubmit={onSubmit}>
      <h3 className="manage__subhead">Новое исключение</h3>
      {banner ? <ErrorMessage>{banner}</ErrorMessage> : null}
      <FormTextField form={form} name="day" label="Дата" type="date" />
      <DayOffCheck form={form} />
      {form.watch('unavailable') ? null : <ExceptionHours form={form} />}
      <BusyButton type="submit" variant="primary" pending={form.formState.isSubmitting} busyLabel="Сохраняем…">
        Сохранить исключение
      </BusyButton>
    </form>
  )
}

function ExceptionHours({ form }: { form: ExceptionForm }) {
  return (
    <div className="manage__hours">
      <FormTextField form={form} name="work_start" label="Начало" type="time" />
      <FormTextField form={form} name="work_end" label="Конец" type="time" />
    </div>
  )
}

function DayOffCheck({ form }: { form: ExceptionForm }) {
  return (
    <label className="manage__check">
      <input type="checkbox" disabled={form.formState.isSubmitting} {...form.register('unavailable')} />
      <span>Выходной</span>
    </label>
  )
}
