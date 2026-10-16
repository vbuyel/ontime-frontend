import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { bookingsApi } from '@/api/bookings.ts'
import type { Booking } from '@/api/types.ts'
import { zodResolver } from '@/auth/zodResolver.ts'
import { applyFieldNotice, readFormFailure } from '@/features/entry/form.ts'
import { errorText } from '@/features/visits/useVisitFacts.ts'
import { DialogForm } from '@/features/visits/visitActions/DialogForm.tsx'
import { FormAreaField } from '@/ui/FormFields.tsx'

const cancelSchema = z.object({
  reason: z.string().trim().max(500, 'Причина не длиннее 500 символов'),
})

type CancelValues = z.infer<typeof cancelSchema>

type CancelDialogProps = {
  bookingId: string
  onClose: () => void
  onSaved: (booking: Booking) => void
}

function useCancel({ bookingId, onSaved }: CancelDialogProps) {
  const [notice, setNotice] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const form = useForm<CancelValues>({ resolver: zodResolver(cancelSchema), defaultValues: { reason: '' } })
  async function submit(values: CancelValues) {
    if (pending) return
    setPending(true)
    setNotice(null)
    try {
      const reason = values.reason.trim()
      onSaved(await bookingsApi.cancel(bookingId, reason === '' ? {} : { reason }, { auth: true }))
    } catch (error) {
      setPending(false)
      const failure = readFormFailure(error)
      if (failure.kind === 'fields' && applyFieldNotice(form, failure.fields)) return
      setNotice(failure.kind === 'text' ? failure.text : errorText(error))
    }
  }
  return { form, notice, pending, submit }
}

export function CancelDialog(props: CancelDialogProps) {
  const { form, notice, pending, submit } = useCancel(props)
  const labels = { cancel: 'Не отменять', submit: 'Отменить', busy: 'Отменяем…' }
  return (
    <DialogForm
      title="Отменить запись"
      pending={pending}
      notice={notice}
      variant="danger"
      labels={labels}
      onClose={props.onClose}
      onSubmit={form.handleSubmit(submit)}
    >
      <FormAreaField form={form} name="reason" label="Причина" hint="Можно не указывать" disabled={false} />
    </DialogForm>
  )
}
