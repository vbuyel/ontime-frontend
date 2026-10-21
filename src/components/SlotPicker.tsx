import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { api, type Slot } from "../api";
import { day, minskDate, timeOf } from "../format";

export const DATES = Array.from({ length: 14 }, (_, offset) => minskDate(offset));

/** Free times read live from the masters' Google calendars; `staffId` null = any master. */
export const useSlots = (slug: string, serviceId: number | undefined, staffId: number | null, date: string) =>
  useQuery({
    queryKey: ["slots", slug, serviceId, staffId, date],
    queryFn: () => {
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
};

/** Date strip and the free times of that date. */
export function SlotPicker({ slug, serviceId, staffId, date, onDate, slot, onSlot, empty }: Props) {
  const slots = useSlots(slug, serviceId, staffId, date);
  const chip = (selected: boolean) => `chip${selected ? " sel" : ""}`;
  return (
    <>
      <div className="lbl">Дата</div>
      <div className="chips strip">
        {DATES.map((value) => (
          <button key={value} className={chip(value === date)} onClick={() => (onDate(value), onSlot(null))}>
            {day(value)}
          </button>
        ))}
      </div>
      <div className="lbl">Время</div>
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
