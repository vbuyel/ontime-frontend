import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api, formJson, type Me, type Org } from "../../api";
import { Field } from "../../components/Field";

export function Settings() {
  const queryClient = useQueryClient();
  const org = useQuery({ queryKey: ["/org"], queryFn: () => api<Org>("/org") });
  const saved = (data: Org) => {
    queryClient.setQueryData(["/org"], data);
    return queryClient.invalidateQueries({ queryKey: ["me"] });
  };
  const save = useMutation({ mutationFn: (form: HTMLFormElement) => api<Org>("/org", formJson(form), "PATCH"), onSuccess: saved });
  if (!org.data) return null;

  return (
    <>
      <h1>Настройки</h1>
      <p className="hint">Данные организации, адрес страницы записи и что должен знать AI-администратор.</p>
      <div className="split">
        <form className="card" onSubmit={(e) => (e.preventDefault(), save.mutate(e.currentTarget))}>
          <h2>Организация</h2>
          <Field label="Название" name="name" defaultValue={org.data.name} />
          <Field label="Адрес страницы записи" name="slug" pattern="[a-z0-9\-]{3,40}" defaultValue={org.data.slug} />
          <p className="hint">
            {location.origin}/b/{org.data.slug} — латиница, цифры и дефис
          </p>
          <CopyLink url={`${location.origin}/b/${org.data.slug}`} />
          <label>
            Что должен знать AI-администратор
            <textarea
              name="knowledge"
              defaultValue={org.data.knowledge}
              placeholder="Парковка во дворе, оплата картой, детские стрижки с 3 лет…"
            />
          </label>
          {save.error && <p className="err">{save.error.message}</p>}
          {save.isSuccess && <p className="ok">Сохранено</p>}
          <button className="btn primary" disabled={save.isPending}>
            Сохранить
          </button>
        </form>
        <div className="stack">
          <LoginData />
          <OwnerAlerts />
        </div>
      </div>
    </>
  );
}

/** Copies the booking page address; falls back to a hidden textarea where the Clipboard API is unavailable. */
function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const area = Object.assign(document.createElement("textarea"), { value: url });
      document.body.append(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }
  return (
    <button type="button" className="btn copy-link" onClick={copy} aria-live="polite">
      {copied ? "Ссылка скопирована" : "Скопировать ссылку"}
    </button>
  );
}

/** The change waits for a link mailed to the current address, so nothing happens if someone else is at the keyboard. */
function LoginData() {
  const me = useQuery({ queryKey: ["me"], queryFn: () => api<Me>("/auth/me") });
  const request = useMutation({
    mutationFn: (form: HTMLFormElement) =>
      api("/auth/change-request", Object.fromEntries(Object.entries(formJson(form)).filter(([, value]) => value !== ""))),
    onSuccess: () => document.querySelector<HTMLFormElement>("#login-data")?.reset(),
  });

  return (
    <form id="login-data" className="card" onSubmit={(e) => (e.preventDefault(), request.mutate(e.currentTarget))}>
      <h2>Email и пароль</h2>
      <p className="hint">
        Сейчас вы входите как {me.data?.email}. Заполните то, что хотите изменить: мы отправим письмо со ссылкой на эту
        почту, и данные поменяются после подтверждения.
      </p>
      <Field label="Новый email" name="email" type="email" required={false} autoComplete="email" />
      <Field label="Новый пароль" name="password" type="password" required={false} minLength={8} autoComplete="new-password" />
      <Field label="Текущий пароль" name="current_password" type="password" autoComplete="current-password" />
      {request.error && <p className="err">{request.error.message}</p>}
      {request.isSuccess && <p className="ok">Мы отправили письмо на {me.data?.email}. Перейдите по ссылке из письма, чтобы подтвердить изменения. Ссылка действует 1 час.</p>}
      <button className="btn primary" disabled={request.isPending}>
        Отправить письмо
      </button>
    </form>
  );
}

export function OwnerAlerts() {
  const telegram = useMutation({
    mutationFn: () => api<{ url: string }>("/integrations/telegram/link"),
    onSuccess: ({ url }) => location.assign(url),
  });
  return (
    <section className="card">
      <h2>Уведомления</h2>
      <p className="hint">Уведомления для владельца придут в Telegram.</p>
      <div className="actions">
        <button className="btn" onClick={() => telegram.mutate()} disabled={telegram.isPending}>
          Подключить Telegram
        </button>
      </div>
      {telegram.error && <p className="err">{telegram.error.message}</p>}
    </section>
  );
}