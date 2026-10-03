import { useId, useState } from 'react'

type SwitchProps = {
  label: string
  checked?: boolean
  defaultChecked?: boolean
  onCheckedChange?: (checked: boolean) => void
  disabled?: boolean
}

export function Switch({
  label,
  checked,
  defaultChecked = false,
  onCheckedChange,
  disabled = false,
}: SwitchProps) {
  const id = useId()
  const [uncontrolled, setUncontrolled] = useState(defaultChecked)
  const isChecked = checked ?? uncontrolled

  function toggle() {
    const next = !isChecked
    if (checked === undefined) setUncontrolled(next)
    onCheckedChange?.(next)
  }

  return (
    <div className="switch">
      <label className="switch__label" htmlFor={id}>
        {label}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        className={isChecked ? 'switch__control switch__control--on' : 'switch__control'}
        aria-checked={isChecked}
        disabled={disabled}
        onClick={toggle}
      >
        <span className="switch__thumb" />
      </button>
    </div>
  )
}
