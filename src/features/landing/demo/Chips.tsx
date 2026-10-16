type ChipsProps<T extends string | number> = {
  label: string
  items: readonly T[]
  selected: T | null
  text: (item: T) => string
  onPick: (item: T) => void
  flush?: boolean
}

/** A captioned row of buttons, one of which is selected. */
export function Chips<T extends string | number>({ label, items, selected, text, onPick, flush }: ChipsProps<T>) {
  return (
    <>
      <div className="landing-lbl">{label}</div>
      <div className="landing-chips" style={flush ? { marginBottom: 0 } : undefined}>
        {items.map((item) => (
          <button
            key={item}
            type="button"
            className={`landing-chip${selected === item ? ' sel' : ''}`}
            onClick={() => onPick(item)}
          >
            {text(item)}
          </button>
        ))}
      </div>
    </>
  )
}
