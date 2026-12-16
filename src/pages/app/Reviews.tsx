import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api, type Review, type ReviewReply, type ReviewStatus } from "../../api";
import { Chips } from "../../components/Chips";
import { Stars } from "../../components/Stars";
import { moment } from "../../format";

const STATUS: Record<ReviewStatus, [label: string, badge: string]> = {
  pending: ["На модерации", ""],
  published: ["Опубликован", "ok"],
  rejected: ["Отклонён", "off"],
  blocked: ["Скрыт", "off"],
};
type Filter = "all" | "unanswered" | ReviewStatus;
const FILTERS: [Filter, string][] = [
  ["all", "Все"],
  ["unanswered", "Без ответа"],
  ["pending", "На модерации"],
  ["published", "Опубликованные"],
];

export function Reviews() {
  const [filter, setFilter] = useState<Filter>("all");
  const reviews = useQuery({ queryKey: ["reviews"], queryFn: () => api<Review[]>("/reviews") });
  const canReply = (review: Review) => review.status === "published" && review.reply === null;
  const list = reviews.data?.filter((review) => (filter === "all" ? true : filter === "unanswered" ? canReply(review) : review.status === filter));

  return (
    <>
      <h1>Отзывы</h1>
      <p className="hint">Ответ владельца публикуется сразу, без модерации, и виден под отзывом на странице вашего бизнеса. Ответить можно один раз.</p>
      <Chips label="Фильтр" options={FILTERS} value={filter} onChange={setFilter} />
      {reviews.error && <p className="err">{reviews.error.message}</p>}
      {reviews.isPending && <p className="hint">Загрузка…</p>}
      {list?.length === 0 && <p>{filter === "all" ? "Отзывов пока нет." : "В этом разделе отзывов нет."}</p>}
      <ul className="review-list">
        {list?.map((review) => (
          <ReviewItem key={review.id} review={review} canReply={canReply(review)} />
        ))}
      </ul>
    </>
  );
}

function ReviewItem({ review, canReply }: { review: Review; canReply: boolean }) {
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [label, badge] = STATUS[review.status];
  const send = useMutation({
    mutationFn: (reply: string) => api<ReviewReply>(`/reviews/${review.id}/reply`, { text: reply }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["reviews"] }),
  });
  const trimmed = text.trim();

  return (
    <li className="card review">
      <div className="review-head">
        <b>{review.author_name}</b>
        <Stars value={review.rating} />
        <span className={`badge ${badge}`}>{label}</span>
        <small>{moment(review.created_at)}</small>
      </div>
      <p>{review.text}</p>
      {review.reply && (
        <blockquote className="reply">
          <b>Ваш ответ · {moment(review.reply.created_at)}</b>
          <p>{review.reply.text}</p>
        </blockquote>
      )}
      {canReply && (
        <form onSubmit={(e) => (e.preventDefault(), trimmed && send.mutate(trimmed))}>
          <label>
            Ваш ответ
            <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder="Спасибо за отзыв!" />
          </label>
          <p className="hint">{trimmed.length} / 1000</p>
          {send.error && <p className="err">{send.error.message}</p>}
          <button className="btn primary" disabled={!trimmed || send.isPending}>
            Ответить
          </button>
        </form>
      )}
    </li>
  );
}