import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api, ApiError, type ClientReview, type ReviewStatus } from "../api";
import { moment } from "../format";
import { Stars, StarInput } from "./Stars";

const STATUS: Record<ReviewStatus, [label: string, badge: string]> = {
  pending: ["На модерации", ""],
  published: ["Опубликован", "ok"],
  rejected: ["Отклонён", "off"],
  blocked: ["Скрыт", "off"],
};

/** The client's review of a finished visit by the booking token: leave it, then read or edit it while it is `pending`. */
export function ReviewForm({ token }: { token: string }) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [rating, setRating] = useState(0);
  const review = useQuery({ queryKey: ["review", token], queryFn: () => api<ClientReview>(`/public/bookings/${token}/review`), retry: false });
  const save = useMutation({
    mutationFn: (text: string) =>
      review.data ? api<ClientReview>(`/public/bookings/${token}/review`, { rating, text }, "PATCH") : api<ClientReview>(`/public/bookings/${token}/review`, { rating, text }),
    onSuccess: (saved) => (queryClient.setQueryData(["review", token], saved), setEditing(false)),
  });

  if (review.isPending) return null;
  // «Отзыв не найден» just means there is none yet: show the empty form
  if (review.isError && !(review.error instanceof ApiError && review.error.status === 404)) return <p className="err">{review.error.message}</p>;

  const current = review.data;
  if (current && !editing) {
    const [label, badge] = STATUS[current.status];
    return (
      <section className="review-mine">
        <h2>Ваш отзыв</h2>
        <p>
          <Stars value={current.rating} /> <span className={`badge ${badge}`}>{label}</span>
        </p>
        <p className="quote">{current.text}</p>
        <p className="hint">Отправлен {moment(current.created_at)}</p>
        {current.can_edit && (
          <button className="btn" onClick={() => (setRating(current.rating), setEditing(true))}>
            Изменить отзыв
          </button>
        )}
      </section>
    );
  }

  return (
    <form
      className="review-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (rating === 0) return;
        save.mutate(String(new FormData(e.currentTarget).get("text")).trim());
      }}
    >
      <h2>{current ? "Изменить отзыв" : "Оставьте отзыв"}</h2>
      <StarInput value={rating} onChange={setRating} />
      <label>
        Что понравилось или не понравилось
        <textarea name="text" required maxLength={1000} defaultValue={current?.text} placeholder="Расскажите о визите" />
      </label>
      <p className="hint">Отзыв появится на странице бизнеса после проверки.</p>
      {save.error && <p className="err">{save.error.message}</p>}
      <div className="actions">
        <button className="btn primary" disabled={save.isPending || rating === 0}>
          {rating === 0 ? "Поставьте оценку" : current ? "Сохранить" : "Отправить отзыв"}
        </button>
        {current && (
          <button type="button" className="btn" onClick={() => setEditing(false)}>
            Отмена
          </button>
        )}
      </div>
    </form>
  );
}