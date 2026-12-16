/** Read-only rating: five stars, the first `value` filled. */
export function Stars({ value, label }: { value: number; label?: string }) {
  return (
    <span className="stars" role="img" aria-label={label ?? `Оценка ${value} из 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <i key={n} className={n <= Math.round(value) ? "on" : undefined}>
          ★
        </i>
      ))}
    </span>
  );
}

/** Five radio stars; a keyboard user moves with the arrow keys as in any radio group. */
export function StarInput({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return (
    <div className="stars input" role="radiogroup" aria-label="Оценка">
      {[1, 2, 3, 4, 5].map((n) => (
        <label key={n} className={n <= value ? "on" : undefined} title={`${n} из 5`}>
          <input type="radio" name="rating" value={n} checked={value === n} onChange={() => onChange(n)} required />★
        </label>
      ))}
    </div>
  );
}

/** «4,7 · 12 отзывов», or the «Новый» badge while there are fewer than 3 reviews. */
export function Rating({ rating, count }: { rating: number | null; count: number }) {
  if (rating === null) return <span className="badge ok">Новый</span>;
  return (
    <span className="rating">
      <Stars value={rating} /> <b>{rating.toLocaleString("ru-RU", { minimumFractionDigits: 1 })}</b>
      <small>
        {count} {plural(count, ["отзыв", "отзыва", "отзывов"])}
      </small>
    </span>
  );
}

export const plural = (n: number, [one, few, many]: [string, string, string]) => {
  const mod10 = n % 10;
  const mod100 = n % 100;
  return mod10 === 1 && mod100 !== 11 ? one : mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20) ? few : many;
};