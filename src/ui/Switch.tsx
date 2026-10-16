import { useId, useState } from 'react'

type SwitchProps = {
  label: string
  checked?: boolean
  defaultChecked?: boolean
  onCheckedChange?: (checked: boolean) => void
  disabled?: boolean
}

export function Switch({ label, checked, defaultChecked = false, onCheckedChange, disabled = false }: SwitchProps) {
  const id = useId()
  const [isChecked, toggle] = useToggle(checked, defaultChecked, onCheckedChange)
  return (
    <div className="switch">
      <label className="switch__label" htmlFor={id}>
        {label}
      </label>
      <SwitchButton id={id} checked={isChecked} disabled={disabled} onToggle={toggle} />
    </div>
  )
}

type SwitchButtonProps = { id: string; checked: boolean; disabled: boolean; onToggle: () => void }

function SwitchButton({ id, checked, disabled, onToggle }: SwitchButtonProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      className={checked ? 'switch__control switch__control--on' : 'switch__control'}
      aria-checked={checked}
      disabled={disabled}
      onClick={onToggle}
    >
      <span className="switch__thumb" />
    </button>
  )
}

/** Controlled when `checked` is given, otherwise it keeps its own state. */
function useToggle(
  checked: boolean | undefined,
  defaultChecked: boolean,
  onCheckedChange: ((checked: boolean) => void) | undefined,
): [boolean, () => void] {
  const [uncontrolled, setUncontrolled] = useState(defaultChecked)
  const isChecked = checked ?? uncontrolled
  function toggle() {
    const next = !isChecked
    if (checked === undefined) setUncontrolled(next)
    onCheckedChange?.(next)
  }
  return [isChecked, toggle]
}
