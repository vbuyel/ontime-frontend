import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, formJson, type Org } from "../../api";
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
          <OwnerAlerts />
        </div>
      </div>
    </>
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
