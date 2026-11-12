import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type PendingRecord } from "../../api";
import { dayOf, moment, timeOf } from "../../format";
import { Records } from "./Records";

export function Requests() {
  const queryClient = useQueryClient();
  const requests = useQuery({
    queryKey: ["records", "pending"],
    queryFn: () => api<PendingRecord[]>("/records/pending"),
    refetchInterval: 60_000,
  });
  const decide = useMutation({
    mutationFn: ({ id, action }: { id: number; action: "confirm" | "decline" }) => api(`/records/${id}/${action}`, {}),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["records"] }), // the answered request moves into «Записи»
  });

  return (
    <>
      <h1>Заявки</h1>
      <h2>Ждут ответа</h2>
      <p className="hint">Новые записи держат время, пока вы не ответите. Без ответа заявка закроется сама к указанному сроку.</p>
      {decide.isError && <p className="err">{decide.error.message}</p>}
      {requests.isSuccess && requests.data.length === 0 && <p>Новых заявок нет.</p>}
      <ul className="bookings">
        {requests.data?.map((record) => (
          <li key={record.id} className="bk">
            <b>{timeOf(record.starts_at)}</b>
            <span>
              {record.client_name} <a href={`tel:${record.client_phone}`}>{record.client_phone}</a>
              <small>
                {dayOf(record.starts_at)} · {record.service} · {record.staff} · ответить до {moment(record.confirm_by)}
              </small>
            </span>
            <span className="badge">Ожидает</span>
            <div className="actions">
              <button className="btn primary" disabled={decide.isPending} onClick={() => decide.mutate({ id: record.id, action: "confirm" })}>
                Подтвердить
              </button>
              <button className="btn" disabled={decide.isPending} onClick={() => decide.mutate({ id: record.id, action: "decline" })}>
                Отклонить
              </button>
            </div>
          </li>
        ))}
      </ul>
      <Records />
    </>
  );
}