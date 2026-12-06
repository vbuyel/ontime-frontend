/** Pill toggles (period, point, section): exactly one is selected, `aria-pressed` tells screen readers which. */
export function Chips<T extends string | number | null>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: [key: T, text: string][];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {options.map(([key, text]) => (
        <button key={String(key)} className={`chip${key === value ? " sel" : ""}`} aria-pressed={key === value} onClick={() => onChange(key)}>
          {text}
        </button>
      ))}
    </div>
  );
}