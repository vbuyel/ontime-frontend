import { useLayoutEffect, useRef, useState, type InputHTMLAttributes, type SelectHTMLAttributes } from "react";
import { phoneDigits } from "../format";

/** `reveal`: a secret field with an eye button that shows what is typed. */
export function Field({ label, reveal, ...input }: { label: string; reveal?: boolean } & InputHTMLAttributes<HTMLInputElement>) {
  const [shown, setShown] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const keepFocus = useRef(false);
  // tapping the eye must not close the phone keyboard: put the focus back after the type changes
  useLayoutEffect(() => {
    if (keepFocus.current) field.current?.focus({ preventScroll: true });
    keepFocus.current = false;
  }, [shown]);
  return (
    <label>
      {label}
      {reveal ? (
        <span className="reveal">
          <input ref={field} required {...input} type={shown ? "text" : "password"} />
          <button
            type="button"
            aria-label={shown ? "Скрыть" : "Показать"}
            aria-pressed={shown}
            onPointerDown={() => (keepFocus.current = document.activeElement === field.current)}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setShown(!shown)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <g className="eye-open">
                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
                <circle cx="12" cy="12" r="3" />
              </g>
              <g className="eye-shut">
                <path d="M2 10c3 4.5 6.5 6.5 10 6.5s7-2 10-6.5M5.5 14.2l-1.8 2.3M12 16.5V19.5M18.5 14.2l1.8 2.3" />
              </g>
            </svg>
          </button>
        </span>
      ) : (
        <input required {...input} />
      )}
    </label>
  );
}

const TIMES = Array.from({ length: 96 }, (_, i) => `${String(i >> 2).padStart(2, "0")}:${String((i % 4) * 15).padStart(2, "0")}`);

/** 24-hour time in 15-minute steps; a native time input follows the OS locale and may show AM/PM. */
export function TimeSelect(select: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...select}>
      <option value="">--:--</option>
      {TIMES.map((time) => (
        <option key={time}>{time}</option>
      ))}
    </select>
  );
}

/** Submits the 9 digits after +375 as `phone`. */
export function PhoneField({ defaultValue = "" }: { defaultValue?: string }) {
  const [digits, setDigits] = useState(defaultValue);
  return (
    <label>
      Телефон
      <span className="phone">
        +375
        <input
          required
          name="phone"
          inputMode="tel"
          autoComplete="tel-national"
          placeholder="29 123 45 67"
          pattern="[0-9]{9}"
          title="9 цифр после +375"
          value={digits}
          onChange={(e) => setDigits(phoneDigits(e.target.value))}
        />
      </span>
    </label>
  );
}