import { ElementChips, pickClass } from '@/features/ai/studio/fields.tsx'
import { useObjectUrls, type References } from '@/features/ai/studio/hooks.ts'
import { MAX_REFERENCES, type Reference } from '@/features/ai/studio/request.ts'

type ReferencesFieldProps = { refs: References; busy: boolean }

/** Example photos (a haircut, a colour); from each only what the client marks is taken. */
export function ReferencesField({ refs, busy }: ReferencesFieldProps) {
  return (
    <div className="ai__field">
      <span>Дополнительные фото (необязательно, до {MAX_REFERENCES})</span>
      <p className="ai__hint">
        Например, пример стрижки или цвета. С каждого фото возьмём только то, что вы отметите, а
        лицо и всё остальное останется с вашего снимка.
      </p>
      {refs.references.length > 0 ? <ReferenceList refs={refs} busy={busy} /> : null}
      {refs.references.length < MAX_REFERENCES ? <AddReferences refs={refs} busy={busy} /> : null}
    </div>
  )
}

function ReferenceList({ refs, busy }: ReferencesFieldProps) {
  const previews = useObjectUrls(refs.references.map((item) => item.file))
  return (
    <ul className="ai__refs">
      {refs.references.map((item, index) => (
        <ReferenceItem
          key={previews[index]}
          item={item}
          index={index}
          preview={previews[index]}
          refs={refs}
          busy={busy}
        />
      ))}
    </ul>
  )
}

type ReferenceItemProps = ReferencesFieldProps & { item: Reference; index: number; preview: string }

function ReferenceItem({ item, index, preview, refs, busy }: ReferenceItemProps) {
  return (
    <li className="ai__ref">
      <div className="ai__ref-photo">
        <img src={preview} alt={`Дополнительное фото ${index + 1}`} />
        <RemoveReference index={index} busy={busy} onRemove={() => refs.remove(item)} />
      </div>
      <div className="ai__ref-take">
        <span>Что взять с этого фото</span>
        <ElementChips
          label={`Что взять с фото ${index + 1}`}
          selected={item.take}
          disabled={busy}
          onToggle={(id) => refs.toggleTake(item, id)}
        />
      </div>
    </li>
  )
}

function RemoveReference({ index, busy, onRemove }: { index: number; busy: boolean; onRemove: () => void }) {
  return (
    <button
      type="button"
      className="ai__ref-remove"
      aria-label={`Убрать фото ${index + 1}`}
      disabled={busy}
      onClick={onRemove}
    >
      ×
    </button>
  )
}

function AddReferences({ refs, busy }: ReferencesFieldProps) {
  return (
    <label className={pickClass(busy)}>
      <input
        className="ai__file-input"
        type="file"
        accept="image/jpeg,image/png"
        multiple
        disabled={busy}
        onChange={(e) => {
          refs.add(Array.from(e.target.files ?? []))
          e.target.value = ''
        }}
      />
      <span className="ai__file-button">Добавить фото</span>
      <span className="ai__file-name">JPEG или PNG, до 10 МБ</span>
    </label>
  )
}
