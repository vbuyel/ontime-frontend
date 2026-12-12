import { Link, useParams } from "react-router";
import { AccountPrompt } from "../../components/AccountPrompt";
import { PublicBookingCard } from "../../components/PublicBookingCard";
import { TelegramLink } from "../../components/TelegramLink";

export function DonePage() {
  const { slug, token } = useParams() as { slug: string; token: string };
  return (
    <PublicBookingCard
      token={token}
      title="Заявка отправлена"
      actions={(booking) => (
        <>
          <div className="actions">
            <TelegramLink booking={booking} />
            <Link className="btn" to={`/b/${slug}`}>
              Записаться ещё
            </Link>
          </div>
          <AccountPrompt />
        </>
      )}
    />
  );
}