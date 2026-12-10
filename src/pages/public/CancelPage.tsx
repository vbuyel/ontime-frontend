import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useParams } from "react-router";
import { api, type PublicBooking, type Slot } from "../../api";
import { PublicBookingCard } from "../../components/PublicBookingCard";
import { ReviewForm } from "../../components/ReviewForm";
import { SlotPicker } from "../../components/SlotPicker";
import { TelegramLink } from "../../components/TelegramLink";
import { minskDate, timeOf } from "../../format";

export function CancelPage() {
  const { token } = useParams() as { token: string };
  const queryClient = useQueryClient();
  const [moving, setMoving] = useState(false);
  const [date, setDate] = useState(minskDate);
  const [slot, setSlot] = useState<Slot | null>(null);
  const cancel = useMutation({ mutationFn: (_slug: string) => api(`/public/bookings/${token}/cancel`, {}) });
  const move = useMutation({
    mutationFn: (to: Slot) => api<PublicBooking>(`/public/bookings/${token}/move`, { starts_at: to.starts_at }),
    onSuccess: (booking) => (queryClient.setQueryData(["booking", token], booking), setMoving(false), setSlot(null)),
    onError: () => queryClient.invalidateQueries({ queryKey: ["slots"] }),
  });

  if (cancel.isSuccess)
    return (
      <main className="booking">
        <section className="card">
          <h1>Запись отменена</h1>
          <Link className="btn primary" to={`/b/${cancel.variables}`}>
            Записаться снова
          </Link>
        </section>
      </main>
    );

  return (
    <PublicBookingCard
      token={token}
      title={move.isSuccess ? "Запись перенесена" : "Ваша запись"}
      actions={(booking) => {
        const { slug, service_id, staff_id, starts_at, ends_at, confirm_by } = booking;
        // a visit that is over and was confirmed by the organization can be reviewed
        if (new Date(ends_at) <= new Date()) return !confirm_by && <ReviewForm token={token} />;
        if (new Date(starts_at) <= new Date()) return null;
        return (
          <>
            <div className="actions">
              <TelegramLink booking={booking} />
            </div>
            {moving && (
              <SlotPicker
                slug={slug}
                serviceId={service_id}
                staffId={staff_id}
                date={date}
                onDate={setDate}
                slot={slot}
                onSlot={setSlot}
              />
            )}
            {(cancel.error ?? move.error) && <p className="err">{(cancel.error ?? move.error)!.message}</p>}
            <div className="actions">
              {moving ? (
                <>
                  <button className="btn primary" disabled={!slot || move.isPending} onClick={() => move.mutate(slot!)}>
                    {slot ? `Перенести на ${timeOf(slot.starts_at)}` : "Выберите время"}
                  </button>
                  <button className="btn" onClick={() => (setMoving(false), setSlot(null))}>
                    Не переносить
                  </button>
                </>
              ) : (
                <>
                  <button className="btn primary" onClick={() => setMoving(true)}>
                    Перенести
                  </button>
                  <button
                    className="btn"
                    disabled={cancel.isPending}
                    onClick={() => confirm("Отменить запись? Это время станет доступно другим клиентам.") && cancel.mutate(slug)}
                  >
                    Отменить запись
                  </button>
                </>
              )}
            </div>
          </>
        );
      }}
    />
  );
}