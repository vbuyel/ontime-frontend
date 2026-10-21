import { useMutation, useQuery } from "@tanstack/react-query";
import { api, type CallbackRequest } from "../../api";
import { dayOf, timeOf } from "../../format";

export function Callbacks() {
  const callbacks = useQuery({
    queryKey: ["callbacks"],
    queryFn: () => api<CallbackRequest[]>("/callbacks"),
    refetchInterval: 60_000,
  });
  const done = useMutation({
    mutationFn: (id: number) => api(`/callbacks/${id}/done`, {}),
    onSuccess: () => callbacks.refetch(),
  });

  return (
    <>
      <h1>Перезвонить</h1>
      <p className="hint">Вопросы, которые AI-администратор передал вам.</p>
      {callbacks.isSuccess && callbacks.data.length === 0 && <p>Новых просьб нет.</p>}
      <ul className="bookings">
        {callbacks.data?.map((request) => (
          <li key={request.id} className="bk">
            <b>{timeOf(request.created_at)}</b>
            <span>
              {request.name} <a href={`tel:${request.phone}`}>{request.phone}</a>
              <small>
                {dayOf(request.created_at)} · {request.note}
              </small>
            </span>
            <button className="btn" disabled={done.isPending} onClick={() => done.mutate(request.id)}>
              Перезвонил
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
