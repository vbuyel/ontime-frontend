import { useQuery } from "@tanstack/react-query";
import { useState, type CSSProperties } from "react";
import { api, type AnalyticsPeriod, type ChartsReport, type LocationsReport, type RecordOutcome, type Role } from "../../api";
import { day, money, timeOf } from "../../format";
import { Chips } from "../Chips";
import { Donut, LineChart } from "../Charts";

const PERIODS: [AnalyticsPeriod, string][] = [
  ["day", "Сегодня"],
  ["week", "Неделя"],
  ["month", "Месяц"],
];
const OUTCOMES: Record<RecordOutcome, [label: string, color: string]> = {
  completed: ["Выполнены", "var(--teal)"],
  cancelled: ["Отменены", "var(--coral)"],
  no_show: ["Не пришли", "var(--mut)"],
};
const PALETTE = ["var(--teal)", "var(--coral)", "var(--ink)", "var(--mut)", "var(--teal-d)", "var(--red)"];

const percent = (value: number | null) => (value === null ? "—" : `${value}%`);
/** «пн, 12 окт.» for a daily bucket, «14:00» for an hourly one. */
const bucketLabel = (bucket: string) => (bucket.length === 10 ? day(bucket) : timeOf(bucket));
const live = { placeholderData: <T,>(previous: T) => previous, refetchOnWindowFocus: false };

function Stat({ label, value, delta }: { label: string; value: string | number; delta?: number | null }) {
  return (
    <div className="stat">
      <span>{label}</span>
      <b>{value}</b>
      {delta != null && (
        <small className={delta < 0 ? "down" : "up"}>
          {delta > 0 ? "+" : ""}
          {delta}% к прошлому периоду
        </small>
      )}
    </div>
  );
}

/** Bars scaled to the biggest value; the same list the «Загрузка мастеров» card uses. */
function Ranking({ rows }: { rows: { id: number; name: string; note: string; value: number; shown: string }[] }) {
  if (rows.length === 0) return <p>Данных за период пока нет.</p>;
  const max = Math.max(...rows.map((row) => row.value), 1);
  return (
    <ul className="load">
      {rows.map((row) => (
        <li key={row.id} style={{ "--w": `${(row.value / max) * 100}%` } as CSSProperties}>
          <span>
            {row.name}
            <small>{row.note}</small>
          </span>
          <b>{row.shown}</b>
        </li>
      ))}
    </ul>
  );
}

function Compare({ report: { totals, locations } }: { report: LocationsReport }) {
  return (
    <section className="card">
      <h2>Сравнение точек</h2>
      <p className="hint">
        Точек: {totals.locations_count} · выручка {money(totals.revenue)} · записей {totals.records} · средняя загрузка{" "}
        {percent(totals.average_load_pct)}
      </p>
      <div className="split even">
        <Ranking
          rows={locations.map((location) => ({
            id: location.location_id,
            name: location.name,
            note: `${location.records} зап. · загрузка ${percent(location.load_pct)} · чек ${money(location.average_check)} · отмены ${location.cancellation_rate}%`,
            value: Number(location.revenue),
            shown: money(location.revenue),
          }))}
        />
        <Donut
          slices={locations.map((location, i) => ({ label: location.name, value: location.revenue_share_pct, color: PALETTE[i % PALETTE.length] }))}
          format={(share) => `${share}%`}
        />
      </div>
    </section>
  );
}

export function Stats({ role, locationId }: { role: Role; locationId: number | null }) {
  const [period, setPeriod] = useState<AnalyticsPeriod>("month");
  // Google is read live, so the requests are slow: refetch only when the period or the point changes
  const charts = useQuery({
    queryKey: ["/analytics/charts", period, locationId],
    queryFn: () => api<ChartsReport>(`/analytics/charts?period=${period}${locationId === null ? "" : `&location_id=${locationId}`}`),
    ...live,
  });
  const compare = role === "director" && locationId === null;
  const locations = useQuery({
    queryKey: ["/analytics/locations", period],
    queryFn: () => api<LocationsReport>(`/analytics/locations?period=${period}&sort_by=revenue`),
    enabled: compare,
    ...live,
  });
  const data = charts.data;

  return (
    <div className="stack">
      <Chips label="Период" options={PERIODS} value={period} onChange={setPeriod} />
      {charts.error && <p className="err">{charts.error.message}</p>}
      {charts.isPending && <p className="hint">Считаем…</p>}
      {data && (
        <div className="stack" aria-busy={charts.isFetching}>
          <div className="stats">
            <Stat label="выручка" value={money(data.kpi.revenue)} delta={data.kpi.revenue_delta_pct} />
            <Stat label="записей" value={data.kpi.records_total} />
            <Stat label="средний чек" value={money(data.kpi.average_check)} />
            <Stat label="загрузка" value={percent(data.kpi.load_pct)} />
          </div>
          <div className="split even">
            <section className="card">
              <h2>Выручка</h2>
              {data.revenue_series.length === 0 ? (
                <p>За период нет данных.</p>
              ) : (
                <LineChart
                  points={data.revenue_series.map((point) => ({ label: bucketLabel(point.bucket), value: Number(point.revenue) }))}
                  format={money}
                />
              )}
            </section>
            <section className="card">
              <h2>Статусы записей</h2>
              {data.kpi.records_total === 0 ? (
                <p>За период нет записей.</p>
              ) : (
                <Donut
                  slices={data.statuses_pie.map((row) => ({ label: OUTCOMES[row.status][0], value: row.count, color: OUTCOMES[row.status][1] }))}
                  format={String}
                />
              )}
            </section>
          </div>
          <div className="split even">
            <section className="card">
              <h2>Топ услуг</h2>
              <Ranking
                rows={data.top_services.map((service) => ({
                  id: service.service_id,
                  name: service.title,
                  note: `${service.records} зап.`,
                  value: Number(service.revenue),
                  shown: money(service.revenue),
                }))}
              />
            </section>
            <section className="card">
              <h2>Топ мастеров</h2>
              <Ranking
                rows={data.top_staff.map((member) => ({
                  id: member.staff_id,
                  name: member.name,
                  note: `${member.records} зап. · загрузка ${percent(member.load_pct)}`,
                  value: Number(member.revenue),
                  shown: money(member.revenue),
                }))}
              />
            </section>
          </div>
        </div>
      )}
      {compare && locations.data && locations.data.locations.length > 1 && <Compare report={locations.data} />}
    </div>
  );
}