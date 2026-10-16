import { useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useForm, type UseFormReturn } from 'react-hook-form'
import { personnelApi } from '@/api/personnel.ts'
import type { ImageContentType } from '@/api/types.ts'
import { zodResolver } from '@/auth/zodResolver.ts'
import { uploadAiPhoto } from '@/features/ai/upload.ts'
import { applyFieldNotice } from '@/features/entry/form.ts'
import type { RunLocked } from '@/features/work/portfolio/usePortfolio.ts'
import {
  acceptedImage,
  captionSchema,
  failureText,
  imageTypeText,
  portfolioFailure,
  type CaptionValues,
} from '@/features/work/portfolioForm.ts'
import { BusyButton } from '@/ui/BusyButton.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { FormTextField } from '@/ui/FormFields.tsx'

type AddWorkFormProps = {
  personnelId: string
  locked: boolean
  run: RunLocked
  onAdded: () => Promise<void>
}

type PickTargets = { setFile: (file: File | null) => void; setFileError: (text: string | null) => void }

/** Checks a picked file; only the latest pick counts. A wrong type clears the input. */
function usePickHandler({ setFile, setFileError }: PickTargets) {
  const pickGeneration = useRef(0)
  return async (event: ChangeEvent<HTMLInputElement>) => {
    const generation = pickGeneration.current + 1
    pickGeneration.current = generation
    const picked = event.target.files?.[0] ?? null
    setFileError(null)
    const accepted = picked ? await acceptedImage(picked) : null
    if (generation !== pickGeneration.current) return
    setFile(accepted ? picked : null)
    if (picked && !accepted) {
      setFileError(imageTypeText)
      event.target.value = ''
    }
  }
}

/** The chosen photo; only a real JPEG or PNG is kept. `epoch` remounts the file input. */
function useFilePick() {
  const [file, setFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [epoch, setEpoch] = useState(0)
  const onPick = usePickHandler({ setFile, setFileError })
  function clearFile() {
    setFile(null)
    setEpoch((value) => value + 1)
  }
  return { file, fileError, setFileError, epoch, clearFile, onPick }
}

type FilePick = ReturnType<typeof useFilePick>

type UploadInput = { personnelId: string; file: File; contentType: ImageContentType; description: string }

/** Upload URL, the photo itself, then the new work; false when cancelled on the way. */
async function uploadWork(input: UploadInput, signal: AbortSignal): Promise<boolean> {
  const { personnelId, file, contentType, description } = input
  const target = await personnelApi.createPortfolioUploadUrl(personnelId, contentType, { auth: true, signal })
  await uploadAiPhoto(target, file, signal)
  if (signal.aborted) return false
  const item = { storage_key: target.storage_key, description }
  await personnelApi.confirmPortfolioItem(personnelId, item, { auth: true, signal })
  return !signal.aborted
}

/** A new upload cancels the previous one; leaving the page cancels it too. */
function useAbortable() {
  const abortRef = useRef<AbortController | null>(null)
  useEffect(() => () => abortRef.current?.abort(), [])
  return () => {
    const controller = new AbortController()
    abortRef.current?.abort()
    abortRef.current = controller
    return controller.signal
  }
}

type CaptionForm = UseFormReturn<CaptionValues>

function showUploadFailure(error: unknown, form: CaptionForm, pick: FilePick, setBanner: (text: string) => void) {
  const failure = portfolioFailure(error)
  if (failure.kind === 'fields' && applyFieldNotice(form, failure.fields)) return
  if (failure.kind !== 'type') return setBanner(failureText(failure))
  pick.clearFile()
  pick.setFileError(failure.text)
}

/** The picked file once more checked to be JPEG or PNG; otherwise the field shows why. */
async function checkedPhoto(pick: FilePick): Promise<{ file: File; contentType: ImageContentType } | null> {
  if (!pick.file) {
    pick.setFileError('Выберите фото')
    return null
  }
  const contentType = await acceptedImage(pick.file)
  if (contentType) return { file: pick.file, contentType }
  pick.clearFile()
  pick.setFileError(imageTypeText)
  return null
}

function resetAdded(form: CaptionForm, pick: FilePick) {
  form.reset({ description: '' })
  pick.clearFile()
  pick.setFileError(null)
}

function useUpload(props: AddWorkFormProps, form: CaptionForm, pick: FilePick) {
  const [banner, setBanner] = useState<string | null>(null)
  const nextSignal = useAbortable()
  async function upload(values: CaptionValues) {
    setBanner(null)
    const photo = await checkedPhoto(pick)
    if (!photo) return
    const signal = nextSignal()
    try {
      const input = { ...photo, personnelId: props.personnelId, description: values.description }
      if (!(await uploadWork(input, signal))) return
      resetAdded(form, pick)
      await props.onAdded()
    } catch (error) {
      if (!signal.aborted) showUploadFailure(error, form, pick, setBanner)
    }
  }
  return { banner, upload }
}

function useAddWork(props: AddWorkFormProps) {
  const form = useForm<CaptionValues>({ resolver: zodResolver(captionSchema), defaultValues: { description: '' } })
  const pick = useFilePick()
  const { banner, upload } = useUpload(props, form, pick)
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (props.locked || form.formState.isSubmitting) return
    void form.handleSubmit((values) => props.run(() => upload(values)))(event)
  }
  return { form, pick, banner, onSubmit }
}

export function AddWorkForm(props: AddWorkFormProps) {
  const { form, pick, banner, onSubmit } = useAddWork(props)
  const { locked } = props
  return (
    <form className="portfolio-page__add" noValidate onSubmit={onSubmit}>
      {banner ? <ErrorMessage>{banner}</ErrorMessage> : null}
      <PhotoField pick={pick} locked={locked} />
      <FormTextField
        form={form}
        name="description"
        label="Подпись"
        hint="Необязательно, до 500 символов"
        autoComplete="off"
        maxLength={500}
        disabled={locked}
      />
      <AddButton pending={form.formState.isSubmitting} locked={locked} />
    </form>
  )
}

function AddButton({ pending, locked }: { pending: boolean; locked: boolean }) {
  return (
    <BusyButton type="submit" variant="primary" pending={pending} disabled={locked} busyLabel="Добавляем…">
      Добавить
    </BusyButton>
  )
}

function PhotoField({ pick, locked }: { pick: FilePick; locked: boolean }) {
  const fileId = useId()
  const errorId = `${fileId}-error`
  return (
    <div className="field">
      <span className="field__label" id={`${fileId}-label`}>
        Фото
      </span>
      <PhotoPicker pick={pick} locked={locked} fileId={fileId} errorId={errorId} />
      <p className="field__hint">JPEG или PNG.</p>
      {pick.file ? <p className="portfolio-page__file">{pick.file.name}</p> : null}
      {pick.fileError ? (
        <p id={errorId} className="field__error">
          {pick.fileError}
        </p>
      ) : null}
    </div>
  )
}

type PhotoPickerProps = { pick: FilePick; locked: boolean; fileId: string; errorId: string }

function PhotoPicker(props: PhotoPickerProps) {
  const { locked, fileId } = props
  return (
    <div className="portfolio-page__picker">
      <FileInput {...props} />
      <label
        className="button button--normal"
        htmlFor={locked ? undefined : fileId}
        aria-disabled={locked || undefined}
      >
        Выбрать фото
      </label>
    </div>
  )
}

/** The real file input stays hidden; the label styled as a button opens it. */
function FileInput({ pick, locked, fileId, errorId }: PhotoPickerProps) {
  return (
    <input
      key={pick.epoch}
      id={fileId}
      className="portfolio-page__file-input"
      type="file"
      accept="image/jpeg,image/png,.jpg,.jpeg,.png"
      disabled={locked}
      aria-labelledby={`${fileId}-label`}
      aria-invalid={pick.fileError ? true : undefined}
      aria-describedby={pick.fileError ? errorId : undefined}
      onChange={(event) => void pick.onPick(event)}
    />
  )
}
