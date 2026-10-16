import type { AiElement, Generation } from '@/api/types.ts'
import { AI_ELEMENTS, toggleElement } from '@/features/ai/elements.ts'
import { useObjectUrl } from '@/features/ai/studio/hooks.ts'
import { ResultPane } from '@/features/ai/studio/ResultPane.tsx'
import type { DraftState } from '@/features/ai/studio/useStudio.ts'

export function pickClass(busy: boolean): string {
  return `ai__file-pick${busy ? ' ai__file-pick--disabled' : ''}`
}

export function OwnPhotoPicker({ draft, busy }: { draft: DraftState; busy: boolean }) {
  const { file } = draft
  return (
    <div className="ai__field">
      <span>1. Ваше фото (необязательно, JPEG или PNG, до 10 МБ)</span>
      <label className={pickClass(busy)}>
        <OwnPhotoInput draft={draft} busy={busy} />
        <span className="ai__file-button">{file ? 'Заменить' : 'Выбрать фото'}</span>
        <span className={`ai__file-name${file ? ' ai__file-name--chosen' : ''}`}>
          {file ? file.name : 'Файл не выбран'}
        </span>
      </label>
    </div>
  )
}

function OwnPhotoInput({ draft, busy }: { draft: DraftState; busy: boolean }) {
  return (
    <input
      className="ai__file-input"
      type="file"
      accept="image/jpeg,image/png"
      disabled={busy}
      onChange={(e) => {
        draft.onFile(e.target.files?.[0] ?? null)
        // Picking the same file again must still fire onChange.
        e.target.value = ''
      }}
    />
  )
}

/** The photo beside the result; without a photo the result alone. */
export function Compare({ file, shown }: { file: File | null; shown: Generation | null }) {
  const preview = useObjectUrl(file)
  if (preview) {
    return (
      <div className="ai__compare">
        <figure className="ai__pane">
          <img src={preview} alt="Ваше фото" />
          <figcaption>Ваше фото</figcaption>
        </figure>
        <ResultPane generation={shown} />
      </div>
    )
  }
  if (!shown) return null
  return (
    <div className="ai__compare ai__compare--single">
      <ResultPane generation={shown} />
    </div>
  )
}

export function ElementsField({ draft, busy }: { draft: DraftState; busy: boolean }) {
  return (
    <div className="ai__field">
      <span>Что меняем на вашем фото (необязательно)</span>
      <p className="ai__hint">
        Отметьте — и всё остальное на фото останется без изменений.
      </p>
      <ElementChips
        label="Что меняем"
        selected={draft.elements}
        disabled={busy}
        onToggle={(id) => draft.setElements((current) => toggleElement(current, id))}
      />
    </div>
  )
}

type ElementChipsProps = {
  label: string
  selected: AiElement[]
  disabled: boolean
  onToggle: (id: AiElement) => void
}

/** Toggle buttons for the elements a request is about. */
export function ElementChips({ label, selected, disabled, onToggle }: ElementChipsProps) {
  return (
    <div className="ai__chips" role="group" aria-label={label}>
      {AI_ELEMENTS.map((item) => (
        <Chip
          key={item.id}
          label={item.label}
          on={selected.includes(item.id)}
          disabled={disabled}
          onClick={() => onToggle(item.id)}
        />
      ))}
    </div>
  )
}

type ChipProps = { label: string; on: boolean; disabled: boolean; onClick: () => void }

function Chip({ label, on, disabled, onClick }: ChipProps) {
  return (
    <button
      type="button"
      className={`ai__chip${on ? ' ai__chip--on' : ''}`}
      aria-pressed={on}
      disabled={disabled}
      onClick={onClick}
    >
      {label}
    </button>
  )
}

type PromptFieldProps = { draft: DraftState; busy: boolean; allowReferences: boolean }

export function PromptField({ draft, busy, allowReferences }: PromptFieldProps) {
  const fromReferences = allowReferences && draft.file && draft.refs.references.length > 0
  return (
    <label className="ai__field">
      <span>{draft.external ? 'Какой образ хотите увидеть' : '2. Какой образ хотите увидеть'}</span>
      <textarea
        rows={3}
        maxLength={1000}
        value={draft.prompt}
        disabled={busy}
        placeholder={
          fromReferences
            ? 'Необязательно: возьмём только отмеченное на дополнительных фото'
            : 'Например: короткое каре, тёплый русый'
        }
        onChange={(e) => draft.setPrompt(e.target.value)}
      />
    </label>
  )
}

export function ConsentField({ draft, busy, allowReferences }: PromptFieldProps) {
  return (
    <label className="ai__consent">
      <input
        type="checkbox"
        checked={draft.consent}
        disabled={busy}
        onChange={(e) => draft.setConsent(e.target.checked)}
      />
      <span>
        {allowReferences
          ? 'Согласен(на) на обработку фото. Оригиналы удаляются сразу после генерации.'
          : 'Согласен(на) на обработку фото. Оригинал удаляется сразу после генерации.'}
      </span>
    </label>
  )
}
