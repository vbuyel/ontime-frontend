import { useQuery } from "@tanstack/react-query";
import { useState, type CSSProperties } from "react";
import { api, type Analytics as Report, type AnalyticsPeriod, type MasterLoad } from "../../api";
import { dayOf, money } from "../../format";

const PERIODS: [AnalyticsPeriod, string][] = [
  ["day", "Сегодня"],
  ["week", "Неделя"],
  ["month", "Месяц"],
];

const percent = (value: number | null) => (value === null ? "—" : `${value}%`);

/** «45 мин», «2 ч», «1 ч 30 мин». */
const duration = (min: number) => (min < 60 ? `${min} мин` : `${Math.floor(min / 60)} ч${min % 60 ? ` ${min % 60} мин` : ""}`);

/** «пн, 12 окт.» or «пн, 12 окт. — вс, 18 окт.» in Minsk time; `ends_at` is exclusive. */
function range({ starts_at, ends_at }: Report) {
  const from = dayOf(starts_at);
  const to = dayOf(new Date(Date.parse(ends_at) - 1).toISOString());
  return from === to ? from : `${from} — ${to}`;
}

const Stat = ({ label, value }: { label: string; value: string | number }) => (
  <div className="stat">
    <span>{label}</span>
    <b>{value}</b>
  </div>
);

function Master({ master }: { master: MasterLoad }) {
  // the number may exceed 100 (records outside working hours); only the bar is clamped
  const width = Math.min(master.load ?? 0, 100);
  return (
    <li style={{ "--w": `${width}%` } as CSSProperties}>
      <span>
        {master.name}
        <small>
          {master.working_min === null
            ? `${master.records} зап.`
            : `${master.records} зап. · ${duration(master.booked_min)} из ${duration(master.working_min)}`}
        </small>
      </span>
      <b>{percent(master.load)}</b>
    </li>
  );
}

export function Analytics() {
  const [period, setPeriod] = useState<AnalyticsPeriod>("day");
  // Google is read live, so the request is slow: refetch only when the toggle changes or the page opens
  const report = useQuery({
    queryKey: ["/analytics", period],
    queryFn: () => api<Report>(`/analytics?period=${period}`),
    placeholderData: (previous) => previous,
    refetchOnWindowFocus: false,
  });
  const data = report.data;

  return (
    <>
      <h1>Аналитика</h1>
      <div className="chips" role="group" aria-label="Период">
        {PERIODS.map(([key, label]) => (
          <button key={key} className={`chip${key === period ? " sel" : ""}`} aria-pressed={key === period} onClick={() => setPeriod(key)}>
            {label}
          </button>
        ))}
      </div>
      {report.error && <p className="err">{report.error.message}</p>}
      {report.isPending && <p className="hint">Считаем…</p>}
      {data && (
        <div className="stack" aria-busy={report.isFetching}>
          <p className="hint">{range(data)}</p>
          <div className="stats">
            <Stat label="записей" value={data.records} />
            <Stat label="выручка" value={money(data.revenue)} />
            <Stat label="новых клиентов" value={`+${data.new_clients}`} />
            <Stat label="загрузка персонала" value={percent(data.load)} />
          </div>
          <section className="card">
            <h2>Загрузка мастеров</h2>
            {data.staff.length === 0 && <p>Добавьте мастеров в разделе «Мастера».</p>}
            <ul className="load">
              {data.staff.map((master) => (
                <Master key={master.staff_id} master={master} />
              ))}
            </ul>
            {data.staff.some((master) => master.load === null) && (
              <p className="hint">Подключите Google Календарь, чтобы видеть загрузку.</p>
            )}
          </section>
        </div>
      )}
    </>
  );
}