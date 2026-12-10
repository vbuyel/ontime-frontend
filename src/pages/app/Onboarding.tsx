import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { api, type Credential, type CredentialKind } from "../../api";
import { CARDS, CredentialCard } from "./Credentials";
import { OwnerAlerts } from "./Settings";
import { WorkflowList } from "./Workflows";

const STEPS = [
  { key: "google", title: "Google" },
  { key: "services", title: "Услуги и мастера" },
  { key: "telegram", title: "Telegram" },
  { key: "templates", title: "Сценарии" },
];

/** Google (optional: without it the records live in the OnTime calendar) → services and masters → Telegram → review the templates. */
export function Onboarding() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { step = "google" } = useParams();
  const credentials = useQuery({ queryKey: ["/credentials"], queryFn: () => api<Credential[]>("/credentials") });
  if (!credentials.data) return null;

  const at = Math.max(0, STEPS.findIndex((s) => s.key === step));
  const connected = credentials.data.some((c) => c.kind === "google");
  const card = (kind: CredentialKind, back?: string) => (
    <CredentialCard
      card={CARDS.find((c) => c.kind === kind)!}
      saved={credentials.data.find((c) => c.kind === kind)}
      back={back}
    />
  );

  return (
    <div className="onboarding">
      <header>
        <h1>Подключение OnTime</h1>
        <p>Четыре шага — и клиенты записываются онлайн, получают сообщения и напоминания.</p>
      </header>
      <nav className="flow-steps" aria-label="Шаги подключения">
        {STEPS.map((s, i) => (
          <button
            key={s.key}
            className={i < at ? "done" : undefined}
            aria-current={i === at ? "step" : undefined}
            onClick={() => navigate(`/app/onboarding/${s.key}`)}
          >
            {s.title}
          </button>
        ))}
      </nav>
      {params.get("error") && <p className="banner">{params.get("error")}</p>}

      {step === "google" && (
        <>
          <p className="hint">Этот шаг необязателен: без Google Календаря записи ведутся в календаре OnTime. Подключите Google, если хотите, чтобы записи были и там.</p>
          {card("google", "/app/onboarding/google")}
        </>
      )}
      {step === "services" && (
        <section className="card">
          <h2>Добавьте услуги и мастеров</h2>
          <p className="hint">
            {connected
              ? "Для каждого мастера OnTime создаст в вашем Google два календаря: «Записи» и «Рабочие часы». Отметьте в «Рабочих часах» событиями время, когда мастер работает, — в эти часы клиенты смогут записаться. Откройте мастеру доступ к его календарям на странице «Мастера»."
              : "Добавьте услуги и мастеров. Записи клиентов появятся в календаре OnTime."}
          </p>
          <div className="actions">
            <Link className="btn" to="/app/services">
              Услуги
            </Link>
            <Link className="btn" to="/app/staff">
              Мастера
            </Link>
          </div>
        </section>
      )}
      {step === "telegram" && (
        <>
          {card("telegram_bot")}
          <OwnerAlerts />
        </>
      )}
      {step === "templates" && (
        <section className="card">
          <h2>Проверьте сценарии</h2>
          <p className="hint">
            Опубликованные сценарии уже работают. Откройте любой, чтобы поменять текст или время. «Возвращение» —
            рассылка: она начнётся, только когда вы её опубликуете.
          </p>
          <WorkflowList />
        </section>
      )}

      <div className="actions">
        {at > 0 && (
          <button className="btn" onClick={() => navigate(`/app/onboarding/${STEPS[at - 1].key}`)}>
            Назад
          </button>
        )}
        {at < STEPS.length - 1 ? (
          <button className="btn primary" onClick={() => navigate(`/app/onboarding/${STEPS[at + 1].key}`)}>
            {at === 0 && !connected ? "Пропустить" : "Далее"}
          </button>
        ) : (
          <Link className="btn primary" to="/app/workflows">
            Готово
          </Link>
        )}
      </div>
    </div>
  );
}