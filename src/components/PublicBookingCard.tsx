import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { api, type PublicBooking } from "../api";
import { dayOf, timeOf } from "../format";

/** The client's view of one record by its signed token; `actions` renders below the details. */
export function PublicBookingCard({ token, title, actions }: { token: string; title: string; actions: (booking: PublicBooking) => ReactNode }) {
  const booking = useQuery({
    queryKey: ["booking", token],
    queryFn: () => api<PublicBooking>(`/public/bookings/${token}`),
    retry: false,
  });

  if (booking.isPending) return null;
  if (booking.isError) return <main className="booking"><h1>{booking.error.message}</h1></main>;

  const { service, staff, starts_at } = booking.data;

  return (
    <main className="booking">
      <section className="card">
        <h1>{title}</h1>
        <div className="sum">
          <span>
            <b>{service}</b> · {staff}
          </span>
          <span>
            {dayOf(starts_at)} в {timeOf(starts_at)}
          </span>
        </div>
        {actions(booking.data)}
      </section>
    </main>
  );
}
