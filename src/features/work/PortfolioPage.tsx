import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import {
  confirmPortfolioItem,
  createPortfolioUploadUrl,
  deletePortfolioItem,
  listPortfolio,
  updatePortfolioItem,
} from '@/api/personnel.ts'
import type { PortfolioItem } from '@/api/types.ts'
import { zodResolver } from '@/auth/zodResolver.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { applyFieldNotice } from '@/features/entry/form.ts'
import { uploadAiPhoto } from '@/features/ai/upload.ts'
import {
  acceptedImage,
  captionSchema,
  failureText,
  imageTypeText,
  portfolioFailure,
  type CaptionValues,
} from '@/features/work/portfolioForm.ts'
import { Button } from '@/ui/Button.tsx'
import { Dialog } from '@/ui/Dialog.tsx'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import { TextField } from '@/ui/TextField.tsx'
import './portfolio.css'

function ordered(items: PortfolioItem[]): PortfolioItem[] {
  return [...items].sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))
}

export function PortfolioPage() {
  const auth = useAuth()
  const user = auth.user
  // This screen is only the signed-in master. An id in the address is ignored.
  const personnelId = user?.personnel_id ?? ''
  const organizationId = user?.organization_id ?? ''

  if (!user) return null

  if (!personnelId) {
    return (
      <div className="portfolio-page">
        <h1>Портфолио</h1>
        <p className="portfolio-page__note">К аккаунту не привязан мастер, поэтому портфолио недоступно.</p>
      </div>
    )
  }

  return <PortfolioEditor personnelId={personnelId} organizationId={organizationId} />
}

export function PortfolioEditor({
  personnelId,
  organizationId,
  headingLevel = 1,
}: {
  personnelId: string
  organizationId: string
  headingLevel?: 1 | 2
}) {
  const queryClient = useQueryClient()
  const portfolio = useQuery({
    queryKey: ['portfolio', personnelId],
    retry: false,
    queryFn: ({ signal }) => listPortfolio(personnelId, { auth: true, signal }),
  })
  const lockRef = useRef(false)
  const [locked, setLocked] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [removing, setRemoving] = useState<PortfolioItem | null>(null)

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ['portfolio', personnelId] })
    await queryClient.invalidateQueries({ queryKey: ['storefront', 'portfolio', personnelId] })
  }

  async function run(task: () => Promise<void>) {
    if (lockRef.current) return
    lockRef.current = true
    setLocked(true)
    try {
      await task()
    } finally {
      lockRef.current = false
      setLocked(false)
    }
  }

  async function move(item: PortfolioItem, position: number) {
    setActionError(null)
    await run(async () => {
      try {
        const saved = await updatePortfolioItem(personnelId, item.id, { position }, { auth: true })
        if (!saved) return
        await refresh()
      } catch (error) {
        setActionError(failureText(portfolioFailure(error)))
      }
    })
  }

  const items = portfolio.isSuccess && Array.isArray(portfolio.data) ? ordered(portfolio.data) : null

  const Title = headingLevel === 1 ? 'h1' : 'h2'

  return (
    <div className="portfolio-page">
      <Title>Портфолио</Title>
      <p className="portfolio-page__note">На витрине работы идут в том же порядке.</p>
      {organizationId ? (
        <Link className="text-link" to={`/b/${organizationId}/masters/${personnelId}`}>
          Открыть на витрине
        </Link>
      ) : null}

      {portfolio.isPending ? (
        <div className="portfolio-page__grid" aria-busy="true" aria-label="Загружаем">
          <Skeleton height={220} />
          <Skeleton height={220} />
        </div>
      ) : items ? (
        <>
          <section className="portfolio-page__section">
            <h2>Новая работа</h2>
            <AddForm personnelId={personnelId} locked={locked} run={run} onAdded={() => refresh()} />
          </section>
          <section className="portfolio-page__section">
            <h2>Работы</h2>
            {actionError ? <ErrorMessage>{actionError}</ErrorMessage> : null}
            {items.length === 0 ? (
              <EmptyState title="Пока нет работ" text="Добавьте фото JPEG или PNG." />
            ) : (
              <div className="portfolio-page__grid" aria-busy={locked || undefined}>
                {items.map((item, index) => (
                  <WorkCard
                    key={item.id}
                    item={item}
                    index={index}
                    total={items.length}
                    personnelId={personnelId}
                    locked={locked}
                    onMove={(position) => void move(item, position)}
                    onDelete={() => {
                      setActionError(null)
                      setRemoving(item)
                    }}
                    onChanged={refresh}
                    run={run}
                  />
                ))}
              </div>
            )}
          </section>
        </>
      ) : (
        <div className="portfolio-page__status">
          <ErrorMessage>
            {portfolio.isSuccess ? 'Сервер вернул непонятный ответ' : failureText(portfolioFailure(portfolio.error))}
          </ErrorMessage>
          <Button variant="normal" onClick={() => void portfolio.refetch()}>
            Повторить
          </Button>
        </div>
      )}

      {removing ? (
        <DeleteWorkDialog
          personnelId={personnelId}
          item={removing}
          onClose={() => setRemoving(null)}
          onDeleted={async () => {
            setRemoving(null)
            await refresh()
          }}
        />
      ) : null}
    </div>
  )
}

function AddForm({
  personnelId,
  locked,
  run,
  onAdded,
}: {
  personnelId: string
  locked: boolean
  run: (task: () => Promise<void>) => Promise<void>
  onAdded: () => Promise<void>
}) {
  const fileId = useId()
  const errorId = `${fileId}-error`
  const form = useForm<CaptionValues>({
    resolver: zodResolver(captionSchema),
    defaultValues: { description: '' },
  })
  const [file, setFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [banner, setBanner] = useState<string | null>(null)
  const [epoch, setEpoch] = useState(0)
  const pickGeneration = useRef(0)
  const abortRef = useRef<AbortController | null>(null)
  const pending = form.formState.isSubmitting

  useEffect(() => () => abortRef.current?.abort(), [])

  function clearFile() {
    setFile(null)
    setEpoch((value) => value + 1)
  }

  async function onPick(event: ChangeEvent<HTMLInputElement>) {
    const generation = pickGeneration.current + 1
    pickGeneration.current = generation
    const picked = event.target.files?.[0] ?? null
    setFileError(null)
    if (!picked) {
      setFile(null)
      return
    }
    const contentType = await acceptedImage(picked)
    if (generation !== pickGeneration.current) return
    if (!contentType) {
      setFile(null)
      setFileError(imageTypeText)
      event.target.value = ''
      return
    }
    setFile(picked)
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (locked || pending) return
    void form.handleSubmit((values) => run(() => upload(values)))(event)
  }

  async function upload(values: CaptionValues) {
    setBanner(null)
    if (!file) {
      setFileError('Выберите фото')
      return
    }
    const contentType = await acceptedImage(file)
    if (!contentType) {
      clearFile()
      setFileError(imageTypeText)
      return
    }

    const controller = new AbortController()
    abortRef.current?.abort()
    abortRef.current = controller
    try {
      const target = await createPortfolioUploadUrl(personnelId, contentType, { auth: true, signal: controller.signal })
      await uploadAiPhoto(target, file, controller.signal)
      if (controller.signal.aborted) return
      await confirmPortfolioItem(
        personnelId,
        { storage_key: target.storage_key, description: values.description },
        { auth: true, signal: controller.signal },
      )
      if (controller.signal.aborted) return
      form.reset({ description: '' })
      clearFile()
      setFileError(null)
      await onAdded()
    } catch (error) {
      if (controller.signal.aborted) return
      const failure = portfolioFailure(error)
      if (failure.kind === 'fields' && applyFieldNotice(form, failure.fields)) return
      if (failure.kind === 'type') {
        clearFile()
        setFileError(failure.text)
        return
      }
      setBanner(failureText(failure))
    }
  }

  return (
    <form className="portfolio-page__add" noValidate onSubmit={onSubmit}>
      {banner ? <ErrorMessage>{banner}</ErrorMessage> : null}
      <div className="field">
        <span className="field__label" id={`${fileId}-label`}>
          Фото
        </span>
        <div className="portfolio-page__picker">
          <input
            key={epoch}
            id={fileId}
            className="portfolio-page__file-input"
            type="file"
            accept="image/jpeg,image/png,.jpg,.jpeg,.png"
            disabled={locked}
            aria-labelledby={`${fileId}-label`}
            aria-invalid={fileError ? true : undefined}
            aria-describedby={fileError ? errorId : undefined}
            onChange={(event) => void onPick(event)}
          />
          <label
            className="button button--normal"
            htmlFor={locked ? undefined : fileId}
            aria-disabled={locked || undefined}
          >
            Выбрать фото
          </label>
        </div>
        <p className="field__hint">JPEG или PNG.</p>
        {file ? <p className="portfolio-page__file">{file.name}</p> : null}
        {fileError ? (
          <p id={errorId} className="field__error">
            {fileError}
          </p>
        ) : null}
      </div>
      <TextField
        label="Подпись"
        hint="Необязательно, до 500 символов"
        autoComplete="off"
        maxLength={500}
        disabled={locked}
        error={form.formState.errors.description?.message}
        {...form.register('description')}
      />
      <Button type="submit" variant="primary" disabled={locked} aria-busy={pending || undefined}>
        {pending ? 'Добавляем…' : 'Добавить'}
      </Button>
    </form>
  )
}

function WorkCard({
  item,
  index,
  total,
  personnelId,
  locked,
  onMove,
  onDelete,
  onChanged,
  run,
}: {
  item: PortfolioItem
  index: number
  total: number
  personnelId: string
  locked: boolean
  onMove: (position: number) => void
  onDelete: () => void
  onChanged: () => Promise<void>
  run: (task: () => Promise<void>) => Promise<void>
}) {
  const form = useForm<CaptionValues>({
    resolver: zodResolver(captionSchema),
    defaultValues: { description: item.description },
    values: { description: item.description },
    resetOptions: { keepDirtyValues: true },
  })
  const [error, setError] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const draft = form.watch('description')
  const pending = form.formState.isSubmitting
  const changed = draft.trim() !== item.description
  const caption = item.description.trim()

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (locked || pending || !changed) return
    void form.handleSubmit((values) => run(() => save(values)))(event)
  }

  async function save(values: CaptionValues) {
    if (values.description === item.description) return
    setError(null)
    try {
      const saved = await updatePortfolioItem(
        personnelId,
        item.id,
        { description: values.description },
        { auth: true },
      )
      if (!saved) {
        setError('Подпись не изменилась')
        return
      }
      form.reset({ description: values.description })
      await onChanged()
    } catch (failure) {
      const result = portfolioFailure(failure)
      if (result.kind === 'fields' && applyFieldNotice(form, result.fields)) return
      setError(failureText(result))
    }
  }

  return (
    <article className="portfolio-page__card">
      <div className="portfolio-page__frame">
        {failed ? (
          <span className="portfolio-page__fallback">Фото недоступно</span>
        ) : (
          <img src={item.url} alt={caption || 'Работа мастера'} onError={() => setFailed(true)} />
        )}
      </div>
      <form noValidate onSubmit={onSubmit}>
        {error ? <ErrorMessage>{error}</ErrorMessage> : null}
        <TextField
          label="Подпись"
          autoComplete="off"
          maxLength={500}
          disabled={locked}
          error={form.formState.errors.description?.message}
          {...form.register('description')}
        />
        <Button type="submit" variant="normal" disabled={locked || !changed} aria-busy={pending || undefined}>
          {pending ? 'Сохраняем…' : 'Сохранить'}
        </Button>
      </form>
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
    </article>
  )
}

function DeleteWorkDialog({
  personnelId,
  item,
  onClose,
  onDeleted,
}: {
  personnelId: string
  item: PortfolioItem
  onClose: () => void
  onDeleted: () => Promise<void>
}) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function remove() {
    if (pending) return
    setPending(true)
    setError(null)
    try {
      await deletePortfolioItem(personnelId, item.id, { auth: true })
      await onDeleted()
    } catch (failure) {
      setError(failureText(portfolioFailure(failure)))
      setPending(false)
    }
  }

  return (
    <Dialog title="Удалить работу" pending={pending} onClose={onClose}>
      <p className="portfolio-page__note">Фото пропадёт из портфолио и с витрины.</p>
      {error ? <ErrorMessage>{error}</ErrorMessage> : null}
      <div className="dialog__actions">
        <Button variant="danger" disabled={pending} aria-busy={pending || undefined} onClick={() => void remove()}>
          {pending ? 'Удаляем…' : 'Удалить'}
        </Button>
        <Button variant="quiet" disabled={pending} onClick={onClose}>
          Не удалять
        </Button>
      </div>
    </Dialog>
  )
}
