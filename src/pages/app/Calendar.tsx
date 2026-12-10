import { useMutation, useQueries, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { api, type OrgRecord } from "../../api";
import { Chips } from "../../components/Chips";
import { day, dayOf, minskDate, timeOf } from "../../format";

/** YYYY-MM-DD shifted by whole days (calendar arithmetic, so no time-zone surprises). */
const shift = (date: string, by: number) => new Date(Date.parse(`${date}T00:00:00Z`) + by * 86_400_000).toISOString().slice(0, 10);
/** The Monday of the week the date falls in. */
const monday = (date: string) => shift(date, -((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7));

/**
 * The OnTime calendar: a week of records of the organization, a column per day.
 * It reads the same `/records?date=` as the «Записи» page, so it works with or without Google Calendar.
 */
export function Calendar() {
  const [week, setWeek] = useState(() => monday(minskDate()));
  const [staff, setStaff] = useState("");
  const [open, setOpen] = useState<OrgRecord | null>(null);
  const days = Array.from({ length: 7 }, (_, i) => shift(week, i));
  const today = minskDate();
  const weeks = useQueries({
    queries: days.map((date) => ({ queryKey: ["records", "day", date], queryFn: () => api<OrgRecord[]>(`/records?date=${date}`), refetchInterval: 60_000 })),
  });
  const error = weeks.find((query) => query.isError)?.error;
  const all = weeks.flatMap((query) => query.data ?? []);
  const masters = [...new Set(all.map((record) => record.staff))].sort();
  const by = (record: OrgRecord) => staff === "" || record.staff === staff;
  const loading = weeks.some((query) => query.isPending);

  return (
    <>
      <h1>Календарь</h1>
      <div className="export">
        <div className="daynav">
          <button className="btn" aria-label="Предыдущая неделя" onClick={() => setWeek(shift(week, -7))}>
            ‹
          </button>
          <span className="weeklabel">
            {day(days[0])} — {day(days[6])}
          </span>
          <button className="btn" aria-label="Следующая неделя" onClick={() => setWeek(shift(week, 7))}>
            ›
          </button>
          <button className="btn" disabled={week === monday(today)} onClick={() => setWeek(monday(today))}>
            Эта неделя
          </button>
        </div>
        <div className="actions">
          <Link className="btn primary" to="/app/records">
            Создать запись
          </Link>
        </div>
      </div>
      {masters.length > 1 && <Chips label="Мастер" options={[["", "Все мастера"], ...masters.map((name): [string, string] => [name, name])]} value={staff} onChange={setStaff} />}
      {error && <p className="err">{error.message}</p>}
      {loading && <p className="hint">Загрузка…</p>}
      <div className="week">
        {days.map((date, i) => {
          const records = (weeks[i].data ?? []).filter(by).sort((a, b) => a.starts_at.localeCompare(b.starts_at));
          return (
            <section key={date} className={`weekday${date === today ? " today" : ""}`} aria-label={day(date)}>
              <h2>
                {day(date)}
                <small>{records.length > 0 ? records.length : ""}</small>
              </h2>
              {records.length === 0 && <p className="hint">Свободно</p>}
              <ul>
                {records.map((record) => (
                  <li key={record.id}>
                    <button className={`slot ${record.status}`} onClick={() => setOpen(record)}>
                      <b>{timeOf(record.starts_at)}</b>
                      <span>{record.client_name}</span>
                      <small>
                        {record.service} · {record.staff}
                      </small>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      {open && <RecordDialog record={open} onClose={() => setOpen(null)} />}
    </>
  );
}

/** A native modal with the record's details; the owner can cancel it from here. */
function RecordDialog({ record, onClose }: { record: OrgRecord; onClose: () => void }) {
  const queryClient = useQueryClient();
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useMutation({
    mutationFn: () => api(`/records/${record.id}/cancel`, {}),
    onSuccess: () => (queryClient.invalidateQueries({ queryKey: ["records"] }), dialog.current?.close()),
  });
  useEffect(() => dialog.current?.showModal(), []);

  return (
    <dialog className="record-dialog" ref={dialog} onClose={onClose} onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
      <div className="post-body">
        <h2>
          {timeOf(record.starts_at)}–{timeOf(record.ends_at)} · {dayOf(record.starts_at)}
        </h2>
        <p>
          <b>{record.client_name}</b> {record.client_phone && <a href={`tel:${record.client_phone}`}>{record.client_phone}</a>}
        </p>
        <p className="hint">
          {record.service} · {record.staff}
        </p>
        <p>
          <span className={`badge${record.status === "confirmed" ? " ok" : " off"}`}>{record.status === "confirmed" ? "Подтверждена" : "Ожидает подтверждения"}</span>
        </p>
        {cancel.error && <p className="err">{cancel.error.message}</p>}
        <div className="actions">
          <button className="btn" onClick={() => dialog.current?.close()}>
            Закрыть
          </button>
          <button className="btn" disabled={cancel.isPending} onClick={() => confirm("Отменить запись? Клиент получит уведомление.") && cancel.mutate()}>
            Отменить запись
          </button>
        </div>
      </div>
    </dialog>
  );
}