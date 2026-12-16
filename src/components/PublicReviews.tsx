import { useInfiniteQuery } from "@tanstack/react-query";
import { api, type ReviewsPage } from "../api";
import { moment } from "../format";
import { Stars } from "./Stars";

/** Published reviews of a business, ten per page, newest first. */
export function PublicReviews({ slug }: { slug: string }) {
  const reviews = useInfiniteQuery({
    queryKey: ["reviews", slug],
    queryFn: ({ pageParam }) => api<ReviewsPage>(`/public/${slug}/reviews?page=${pageParam}`),
    initialPageParam: 1,
    getNextPageParam: ({ page, total, ...rest }) => (page * (rest.limit ?? rest.page_size ?? 10) < total ? page + 1 : undefined),
  });
  const items = reviews.data?.pages.flatMap((page) => page.items) ?? [];

  if (reviews.isPending) return null;
  if (reviews.isError) return <p className="err">{reviews.error.message}</p>;

  return (
    <section className="reviews" aria-labelledby="reviews-title">
      <h2 id="reviews-title">Отзывы</h2>
      {items.length === 0 && <p className="hint">Отзывов пока нет.</p>}
      <ul>
        {items.map((review) => (
          <li key={review.id} className="card">
            <div className="review-head">
              <b>{review.author_name}</b>
              <Stars value={review.rating} />
              <small>{moment(review.published_at ?? review.created_at)}</small>
            </div>
            <p>{review.text}</p>
            {review.reply && (
              <blockquote className="reply">
                <b>Ответ организации</b>
                <p>{review.reply.text}</p>
              </blockquote>
            )}
          </li>
        ))}
      </ul>
      {reviews.hasNextPage && (
        <div className="actions">
          <button className="btn" disabled={reviews.isFetchingNextPage} onClick={() => reviews.fetchNextPage()}>
            Показать ещё
          </button>
        </div>
      )}
    </section>
  );
}