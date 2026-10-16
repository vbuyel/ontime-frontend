import { useState } from 'react'
import { useForm, type UseFormReturn } from 'react-hook-form'
import { z } from 'zod'
import { bookingsApi } from '@/api/bookings.ts'
import type { Review } from '@/api/types.ts'
import { zodResolver } from '@/auth/zodResolver.ts'
import { applyFieldNotice, readFormFailure } from '@/features/entry/form.ts'
import { errorText } from '@/features/visits/useVisitFacts.ts'
import { DialogForm } from '@/features/visits/visitActions/DialogForm.tsx'
import { isAlreadyReviewed, reviewRefusal } from '@/features/visits/visitActions/errors.ts'
import { FormAreaField } from '@/ui/FormFields.tsx'

const ratings = ['1', '2', '3', '4', '5'] as const

const reviewSchema = z.object({
  rating: z.enum(ratings, { error: 'Поставьте оценку от 1 до 5' }),
  comment: z.string().trim().max(2000, 'Комментарий не длиннее 2000 символов'),
})

type ReviewValues = z.infer<typeof reviewSchema>
type ReviewForm = UseFormReturn<ReviewValues>

type ReviewDialogProps = {
  bookingId: string
  onClose: () => void
  onSaved: (review: Review) => void
  onAlreadyReviewed: () => void
}

function reviewBody(values: ReviewValues) {
  const comment = values.comment.trim()
  const rating = Number(values.rating)
  return comment === '' ? { rating } : { rating, comment }
}

/** Field errors go back into the form; the rest becomes the dialog's notice. */
function showReviewFailure(error: unknown, form: ReviewForm, setNotice: (notice: string) => void) {
  const refusal = reviewRefusal(error)
  if (refusal) return setNotice(refusal)
  const failure = readFormFailure(error)
  if (failure.kind === 'fields' && applyFieldNotice(form, failure.fields)) return
  setNotice(failure.kind === 'text' ? failure.text : errorText(error))
}

function useReviewForm(): ReviewForm {
  return useForm<ReviewValues>({
    resolver: zodResolver(reviewSchema),
    defaultValues: { rating: undefined, comment: '' },
  })
}

function useReview({ bookingId, onSaved, onAlreadyReviewed }: ReviewDialogProps) {
  const [notice, setNotice] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const form = useReviewForm()
  async function submit(values: ReviewValues) {
    if (pending) return
    setPending(true)
    setNotice(null)
    try {
      onSaved(await bookingsApi.review(bookingId, reviewBody(values), { auth: true }))
    } catch (error) {
      setPending(false)
      if (isAlreadyReviewed(error)) onAlreadyReviewed()
      else showReviewFailure(error, form, setNotice)
    }
  }
  return { form, notice, pending, submit }
}

export function ReviewDialog(props: ReviewDialogProps) {
  const { form, notice, pending, submit } = useReview(props)
  const labels = { cancel: 'Не отправлять', submit: 'Отправить отзыв', busy: 'Отправляем…' }
  return (
    <DialogForm
      title="Отзыв"
      pending={pending}
      notice={notice}
      variant="primary"
      labels={labels}
      onClose={props.onClose}
      onSubmit={form.handleSubmit(submit)}
    >
      <RatingChoice form={form} />
      <FormAreaField form={form} name="comment" label="Комментарий" hint="Можно не указывать" disabled={false} />
    </DialogForm>
  )
}

function RatingChoice({ form }: { form: ReviewForm }) {
  const ratingError = form.formState.errors.rating?.message
  return (
    <>
      <fieldset className="rating">
        <legend className="field__label">Оценка</legend>
        {ratings.map((score) => (
          <label key={score} className="rating__choice">
            <input type="radio" value={score} {...form.register('rating')} />
            <span>{score}</span>
          </label>
        ))}
      </fieldset>
      {ratingError ? <p className="field__error">{ratingError}</p> : null}
    </>
  )
}
