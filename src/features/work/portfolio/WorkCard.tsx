import { useState, type FormEvent } from 'react'
import { useForm, type UseFormReturn } from 'react-hook-form'
import { personnelApi } from '@/api/personnel.ts'
import type { PortfolioItem } from '@/api/types.ts'
import { zodResolver } from '@/auth/zodResolver.ts'
import { applyFieldNotice } from '@/features/entry/form.ts'
import type { RunLocked } from '@/features/work/portfolio/usePortfolio.ts'
import { captionSchema, failureText, portfolioFailure, type CaptionValues } from '@/features/work/portfolioForm.ts'
import { BusyButton } from '@/ui/BusyButton.tsx'
import { Button } from '@/ui/Button.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { FormTextField } from '@/ui/FormFields.tsx'

export type WorkCardProps = {
  item: PortfolioItem
  index: number
  total: number
  personnelId: string
  locked: boolean
  onMove: (position: number) => void
  onDelete: () => void
  onChanged: () => Promise<void>
  run: RunLocked
}

type CaptionForm = UseFormReturn<CaptionValues>

function useCaptionForm(item: PortfolioItem): CaptionForm {
  return useForm<CaptionValues>({
    resolver: zodResolver(captionSchema),
    defaultValues: { description: item.description },
    values: { description: item.description },
    resetOptions: { keepDirtyValues: true },
  })
}

/** Saves a changed caption; "nothing changed" and field errors are shown on the card. */
function useSaveCaption({ item, personnelId, onChanged }: WorkCardProps, form: CaptionForm) {
  const [error, setError] = useState<string | null>(null)
  async function save(values: CaptionValues) {
    if (values.description === item.description) return
    setError(null)
    try {
      const body = { description: values.description }
      const saved = await personnelApi.updatePortfolioItem(personnelId, item.id, body, { auth: true })
      if (!saved) return setError('Подпись не изменилась')
      form.reset(body)
      await onChanged()
    } catch (failure) {
      const result = portfolioFailure(failure)
      if (result.kind === 'fields' && applyFieldNotice(form, result.fields)) return
      setError(failureText(result))
    }
  }
  return { error, save }
}

function useCaption(props: WorkCardProps) {
  const { item, locked, run } = props
  const form = useCaptionForm(item)
  const { error, save } = useSaveCaption(props, form)
  const changed = form.watch('description').trim() !== item.description
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (locked || form.formState.isSubmitting || !changed) return
    void form.handleSubmit((values) => run(() => save(values)))(event)
  }
  return { form, error, changed, onSubmit }
}

export function WorkCard(props: WorkCardProps) {
  const caption = useCaption(props)
  return (
    <article className="portfolio-page__card">
      <WorkPhoto item={props.item} />
      <CaptionEditor caption={caption} locked={props.locked} />
      <WorkActions {...props} />
    </article>
  )
}

function CaptionEditor({ caption, locked }: { caption: ReturnType<typeof useCaption>; locked: boolean }) {
  const { form } = caption
  return (
    <form noValidate onSubmit={caption.onSubmit}>
      {caption.error ? <ErrorMessage>{caption.error}</ErrorMessage> : null}
      <FormTextField
        form={form}
        name="description"
        label="Подпись"
        autoComplete="off"
        maxLength={500}
        disabled={locked}
      />
      <SaveCaption form={form} disabled={locked || !caption.changed} />
    </form>
  )
}

function SaveCaption({ form, disabled }: { form: CaptionForm; disabled: boolean }) {
  return (
    <BusyButton
      type="submit"
      variant="normal"
      pending={form.formState.isSubmitting}
      disabled={disabled}
      busyLabel="Сохраняем…"
    >
      Сохранить
    </BusyButton>
  )
}

function WorkPhoto({ item }: { item: PortfolioItem }) {
  const [failed, setFailed] = useState(false)
  const caption = item.description.trim()
  return (
    <div className="portfolio-page__frame">
      {failed ? (
        <span className="portfolio-page__fallback">Фото недоступно</span>
      ) : (
        <img src={item.url} alt={caption || 'Работа мастера'} onError={() => setFailed(true)} />
      )}
    </div>
  )
}

function WorkActions({ index, total, locked, onMove, onDelete }: WorkCardProps) {
  return (
    <div className="portfolio-page__actions">
      {index > 0 ? (
        <Button variant="quiet" disabled={locked} onClick={() => onMove(index - 1)}>
          Раньше
        </Button>
      ) : null}
      {index < total - 1 ? (
        <Button variant="quiet" disabled={locked} onClick={() => onMove(index + 1)}>
          Позже
        </Button>
      ) : null}
      <Button variant="danger" disabled={locked} onClick={onDelete}>
        Удалить
      </Button>
    </div>
  )
}
