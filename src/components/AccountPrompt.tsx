import { Link } from "react-router";
import { useVisitor } from "./AccountLinks";

/** On the page after a booking: invite a visitor without an account to create one, and point everyone to the catalog. */
export function AccountPrompt() {
  const visitor = useVisitor();
  if (visitor === "loading" || visitor === "owner") return null;
  return (
    <section className="account-prompt">
      {visitor === "guest" ? (
        <>
          <h2>Создайте аккаунт клиента</h2>
          <p className="hint">Свои данные будут в одном месте: имя и телефон не придётся вводить заново, а личные данные можно удалить в любой момент.</p>
          <div className="actions">
            <Link className="btn primary" to="/client/signup">
              Создать аккаунт
            </Link>
            <Link className="btn" to="/client/login">
              Войти
            </Link>
          </div>
        </>
      ) : (
        <p className="hint">
          Ваш аккаунт: <Link to="/account">открыть</Link>
        </p>
      )}
      <p className="hint">
        <Link to="/catalog">Найти другие услуги в каталоге</Link>
      </p>
    </section>
  );
}