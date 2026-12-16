import type { PublicBooking } from "../api";

/** Telegram state of a record on the client's pages: connected, a link to the bot, or nothing while the bot is not set up. */
export function TelegramLink({ booking }: { booking: Pick<PublicBooking, "telegram_link" | "telegram_linked"> }) {
  if (booking.telegram_linked) return <span className="badge ok">Telegram подключён</span>;
  if (!booking.telegram_link) return null;
  return (
    <a className="btn primary" href={booking.telegram_link} target="_blank" rel="noreferrer">
      Получать уведомления в Telegram
    </a>
  );
}