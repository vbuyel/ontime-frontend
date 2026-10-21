import { useState, type InputHTMLAttributes, type SelectHTMLAttributes } from "react";
import { phoneDigits } from "../format";

export function Field({ label, ...input }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label>
      {label}
      <input required {...input} />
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
export function PhoneField() {
  const [digits, setDigits] = useState("");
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
