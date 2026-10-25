import { Link, useParams } from "react-router";
import { PublicBookingCard } from "../../components/PublicBookingCard";

export function DonePage() {
  const { slug, token } = useParams() as { slug: string; token: string };
  return (
    <PublicBookingCard
      token={token}
      title="Заявка отправлена"
      actions={({ telegram_link }) => (
        <div className="actions">
          {telegram_link && (
            <a className="btn primary" href={telegram_link} target="_blank" rel="noreferrer">
              Получать уведомления в Telegram
            </a>
          )}
          <Link className="btn" to={`/b/${slug}`}>
            Записаться ещё
          </Link>
        </div>
      )}
    />
  );
}
