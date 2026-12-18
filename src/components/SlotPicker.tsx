import { useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { api, type Slot } from "../api";
import { day, minskDate, timeOf } from "../format";

const WEEKDAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

/** Month grid, Monday first; days before today (Minsk) are disabled. */
function Calendar({ value, onChange }: { value: string; onChange: (date: string) => void }) {
  const today = minskDate();
  const [month, setMonth] = useState(value.slice(0, 7));
  const [year, index] = month.split("-").map(Number);
  const first = new Date(Date.UTC(year, index - 1, 1));
  const shift = (by: number) => setMonth(new Date(Date.UTC(year, index - 1 + by, 1)).toISOString().slice(0, 7));
  const count = new Date(Date.UTC(year, index, 0)).getUTCDate();
  return (
    <div className="cal">
      <div className="cal-head">
        <button aria-label="Предыдущий месяц" disabled={month <= today.slice(0, 7)} onClick={() => shift(-1)}>
          ‹
        </button>
        <b>{first.toLocaleDateString("ru-RU", { month: "long", timeZone: "UTC" })} {year}</b>
        <button aria-label="Следующий месяц" onClick={() => shift(1)}>
          ›
        </button>
      </div>
      <div className="cal-grid">
        {WEEKDAYS.map((name) => (
          <span key={name}>{name}</span>
        ))}
        {Array.from({ length: count }, (_, offset) => {
          const date = `${month}-${String(offset + 1).padStart(2, "0")}`;
          return (
            <button
              key={date}
              style={offset ? undefined : { gridColumnStart: ((first.getUTCDay() + 6) % 7) + 1 }}
              className={date === value ? "sel" : date === today ? "today" : undefined}
              disabled={date < today}
              onClick={() => onChange(date)}
            >
              {offset + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Free times read live from the masters' Google calendars; `staffId` null = any master. */
export const useSlots = (
  slug: string,
  serviceId: number | undefined,
  staffId: number | null,
  date: string,
  demoStaffIds?: number[],
) =>
  useQuery({
    queryKey: ["slots", slug, serviceId, staffId, date, demoStaffIds],
    queryFn: () => {
      if (demoStaffIds?.length) {
        // Sample availability for fake catalog profiles; no real calendar is queried.
        const hours = [10, 12, 14, 16, 18];
        return Promise.resolve(hours.map((hour, index) => ({
          staff_id: staffId ?? demoStaffIds[index % demoStaffIds.length],
          starts_at: `${date}T${String(hour).padStart(2, "0")}:00:00+03:00`,
        })));
      }
      const query = new URLSearchParams({ service_id: String(serviceId), day: date });
      if (staffId !== null) query.set("staff_id", String(staffId));
      return api<Slot[]>(`/public/${slug}/slots?${query}`);
    },
    enabled: serviceId !== undefined,
  });

type Props = {
  slug: string;
  serviceId: number;
  staffId: number | null;
  date: string;
  onDate: (date: string) => void;
  slot: Slot | null;
  onSlot: (slot: Slot | null) => void;
  empty?: ReactNode;
  demoStaffIds?: number[];
};

/** Month calendar and the free times of the chosen date. */
export function SlotPicker({ slug, serviceId, staffId, date, onDate, slot, onSlot, empty, demoStaffIds }: Props) {
  const slots = useSlots(slug, serviceId, staffId, date, demoStaffIds);
  const chip = (selected: boolean) => `chip${selected ? " sel" : ""}`;
  return (
    <>
      <div className="lbl">Дата</div>
      <Calendar key={date.slice(0, 7)} value={date} onChange={(value) => (onDate(value), onSlot(null))} />
      <div className="lbl">Время · {day(date)}</div>
      <div className="chips">
        {slots.data?.map((item) => (
          <button key={item.starts_at} className={chip(item.starts_at === slot?.starts_at)} onClick={() => onSlot(item)}>
            {timeOf(item.starts_at)}
          </button>
        ))}
      </div>
      {slots.isError && <p className="err">{slots.error.message}</p>}
      {slots.data?.length === 0 && (empty ?? <p className="hint">На этот день свободного времени нет.</p>)}
    </>
  );
}
