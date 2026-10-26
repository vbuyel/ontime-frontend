import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { useSearchParams } from "react-router";
import { api, formJson, type Credential, type CredentialKind } from "../../api";
import { Field } from "../../components/Field";

type Card = { kind: CredentialKind; title: string; hint: string; account: string; form?: ReactNode };

export const CARDS: Card[] = [
  {
    kind: "telegram_bot",
    title: "Telegram-бот",
    hint: "Свой бот из @BotFather. Без него клиентам пишет общий бот OnTime.",
    account: "ID бота",
    form: <Field label="Токен бота" name="token" autoComplete="off" placeholder="123456789:AA…" />,
  },
  {
    kind: "google",
    title: "Google Календарь",
    hint: "Здесь хранятся записи и рабочие часы мастеров: у каждого мастера появятся календари «Записи» и «Рабочие часы». Без Google онлайн-запись не работает.",
    account: "Аккаунт",
  },
  {
    kind: "smtp",
    title: "Email",
    hint: "Свой почтовый сервер. Без него письма уходят с адреса OnTime, а ответы приходят на вашу почту.",
    account: "Сервер",
    form: (
      <>
        <div className="pair">
          <Field label="Сервер SMTP" name="host" placeholder="smtp.yandex.ru" />
          <Field label="Порт" name="port" type="number" defaultValue={587} />
        </div>
        <Field label="Логин" name="user" autoComplete="off" />
        <Field label="Пароль" name="password" type="password" autoComplete="new-password" />
      </>
    ),
  },
];

export function Credentials() {
  const [params] = useSearchParams();
  const credentials = useQuery({ queryKey: ["/credentials"], queryFn: () => api<Credential[]>("/credentials") });
  if (!credentials.data) return null;

  return (
    <>
      <h1>Подключения</h1>
      <p className="hint">Google Календарь, Telegram и почта, через которые OnTime работает от вашего имени.</p>
      {params.get("error") && <p className="banner">{params.get("error")}</p>}
      <div className="cards">
        {CARDS.map((card) => (
          <CredentialCard key={card.kind} card={card} saved={credentials.data.find((c) => c.kind === card.kind)} />
        ))}
      </div>
    </>
  );
}

/** `back`: the page Google returns the owner to. */
export function CredentialCard({ card, saved, back }: { card: Card; saved?: Credential; back?: string }) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["/credentials"] });
  const save = useMutation({
    mutationFn: (form: HTMLFormElement) => api(`/credentials/${card.kind}`, formJson(form), "PUT"),
    onSuccess: () => (setEditing(false), refresh()),
  });
  const test = useMutation({ mutationFn: () => api(`/credentials/${card.kind}/test`, {}) });
  const remove = useMutation({ mutationFn: () => api(`/credentials/${card.kind}`, undefined, "DELETE"), onSuccess: refresh });
  const error = save.error ?? test.error ?? remove.error;

  return (
    <section className="card">
      <div className="card-head">
        <h2>{card.title}</h2>
        <span className={saved ? "badge ok" : "badge off"}>{saved ? "Подключено" : "Не подключено"}</span>
      </div>
      <p className="hint">{card.hint}</p>
      {saved && (
        <p className="sum">
          {card.account}: {saved.external_id}
        </p>
      )}
      {card.form && (editing || !saved) ? (
        <form onSubmit={(e) => (e.preventDefault(), save.mutate(e.currentTarget))}>
          {card.form}
          {error && <p className="err">{error.message}</p>}
          <div className="actions">
            <button className="btn primary" disabled={save.isPending}>
              {save.isPending ? "Проверяем…" : "Подключить"}
            </button>
            {saved && (
              <button type="button" className="btn" onClick={() => setEditing(false)}>
                Отмена
              </button>
            )}
          </div>
        </form>
      ) : (
        <>
          {error && <p className="err">{error.message}</p>}
          {test.isSuccess && <p className="ok">Всё работает</p>}
          <div className="actions">
            {saved && (
              <button className="btn" onClick={() => test.mutate()} disabled={test.isPending}>
                {test.isPending ? "Проверяем…" : "Проверить"}
              </button>
            )}
            {card.form ? (
              <button className="btn" onClick={() => setEditing(true)}>
                Изменить
              </button>
            ) : (
              <a
                className={saved ? "btn" : "btn primary"}
                href={`/api/integrations/google/connect${back ? `?back=${back}` : ""}`}
              >
                {saved ? "Подключить заново" : "Подключить"}
              </a>
            )}
            {saved && (
              <button className="btn" onClick={() => remove.mutate()} disabled={remove.isPending}>
                Отключить
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
