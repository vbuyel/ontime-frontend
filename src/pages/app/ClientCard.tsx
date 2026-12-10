import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { api, formJson, type ClientCard as Card, type ClientRecord, type ClientTelegram } from "../../api";
import { Field, PhoneField } from "../../components/Field";
import { moment, money, phoneDigits, timeOf } from "../../format";

const RECORD: Record<ClientRecord["status"], [label: string, badge: string]> = {
  pending: ["Ожидает", ""],
  confirmed: ["Подтверждена", "ok"],
  done: ["Состоялась", "ok"],
};

/** `/app/clients/:id`: profile, notes, tags, Telegram, blocking and the history of visits. */
export function ClientCard() {
  const { id } = useParams() as { id: string };
  const client = useQuery({ queryKey: ["/clients", id], queryFn: () => api<Card>(`/clients/${id}`) });
  const data = client.data;

  if (client.error) return <p className="err">{client.error.message}</p>;
  if (!data) return null;

  const deleted = data.deleted_at !== null;
  return (
    <div className="client-card">
      <p className="back">
        <Link to="/app/clients">← Все клиенты</Link>
      </p>
      <h1>{data.name}</h1>
      <p className="client-badges">
        {data.blocked_at && <span className="badge">Заблокирован</span>}
        {deleted && <span className="badge off">Удалён</span>}
        <span className={`badge ${data.telegram_connected ? "ok" : "off"}`}>{data.telegram_connected ? "Telegram подключён" : "Telegram не подключён"}</span>
      </p>
      <ul className="stat-row">
        <li>
          <b>{data.visits_count}</b>
          <span>визитов</span>
        </li>
        <li>
          <b>{money(data.revenue)}</b>
          <span>выручка</span>
        </li>
        <li>
          <b>{data.last_visit_at ? moment(data.last_visit_at) : "—"}</b>
          <span>последний визит</span>
        </li>
        <li>
          <b>{moment(data.created_at)}</b>
          <span>впервые</span>
        </li>
      </ul>
      {deleted ? (
        <p className="hint">Клиент удалён: личные данные стёрлись, история записей сохранена.</p>
      ) : (
        <div className="split">
          <div className="stack">
            <EditForm client={data} />
            <Tags client={data} />
          </div>
          <div className="stack">
            <TelegramBlock client={data} />
            <BlockBlock client={data} />
            <DeleteBlock client={data} />
          </div>
        </div>
      )}
      <History records={data.records} />
    </div>
  );
}

const useRefresh = () => {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ["/clients"] });
};

function EditForm({ client }: { client: Card }) {
  const refresh = useRefresh();
  const save = useMutation({
    mutationFn: (form: HTMLFormElement) => {
      const { name, phone, email, notes } = formJson(form);
      return api<Card>(`/clients/${client.id}`, { name, phone: `+375${phone}`, email: email || null, notes }, "PATCH");
    },
    onSuccess: refresh,
  });

  return (
    <form className="card" onSubmit={(e) => (e.preventDefault(), save.mutate(e.currentTarget))}>
      <h2>Профиль</h2>
      <Field label="Имя" name="name" defaultValue={client.name} maxLength={100} />
      <PhoneField defaultValue={phoneDigits(client.phone ?? "")} />
      <Field label="Email" name="email" type="email" required={false} defaultValue={client.email ?? ""} />
      <label>
        Заметки
        <textarea name="notes" maxLength={2000} defaultValue={client.notes} placeholder="Предпочтения, аллергии, особенности" />
      </label>
      {save.error && <p className="err">{save.error.message}</p>}
      {save.isSuccess && <p className="ok">Сохранено</p>}
      <button className="btn primary" disabled={save.isPending}>
        Сохранить
      </button>
    </form>
  );
}

function Tags({ client }: { client: Card }) {
  const refresh = useRefresh();
  const add = useMutation({ mutationFn: (tag: string) => api<{ tags: string[] }>(`/clients/${client.id}/tags`, { tag }), onSuccess: refresh });
  const remove = useMutation({ mutationFn: (tag: string) => api<{ tags: string[] }>(`/clients/${client.id}/tags/${encodeURIComponent(tag)}`, undefined, "DELETE"), onSuccess: refresh });

  return (
    <section className="card">
      <h2>Теги</h2>
      {client.tags.length === 0 && <p className="hint">Тегов нет. Отметьте клиента, например «vip» или «постоянный».</p>}
      <ul className="tags">
        {client.tags.map((tag) => (
          <li key={tag}>
            {tag}
            <button type="button" aria-label={`Убрать тег ${tag}`} disabled={remove.isPending} onClick={() => remove.mutate(tag)}>
              ×
            </button>
          </li>
        ))}
      </ul>
      {client.tags.length < 10 && (
        <form
          className="tag-add"
          onSubmit={(e) => {
            e.preventDefault();
            const input = e.currentTarget.elements.namedItem("tag") as HTMLInputElement;
            if (input.value.trim()) add.mutate(input.value.trim(), { onSuccess: () => (input.value = "") });
          }}
        >
          <input name="tag" maxLength={20} placeholder="Новый тег" aria-label="Новый тег" />
          <button className="btn" disabled={add.isPending}>
            Добавить
          </button>
        </form>
      )}
      {(add.error ?? remove.error) && <p className="err">{(add.error ?? remove.error)!.message}</p>}
    </section>
  );
}

function TelegramBlock({ client }: { client: Card }) {
  const queryClient = useQueryClient();
  const [copied, setCopied] = useState(false);
  const status = useQuery({ queryKey: ["/clients", String(client.id), "telegram"], queryFn: () => api<ClientTelegram>(`/clients/${client.id}/telegram`) });
  const unlink = useMutation({
    mutationFn: () => api(`/clients/${client.id}/telegram`, undefined, "DELETE"),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/clients"] }),
  });
  const copy = async (url: string) => {
    await navigator.clipboard.writeText(url).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  const data = status.data;

  return (
    <section className="card">
      <h2>Telegram</h2>
      {status.error && <p className="err">{status.error.message}</p>}
      {data?.telegram_linked && (
        <>
          <p>
            <span className="badge ok">Подключён</span> Уведомления о записях приходят клиенту в Telegram.
          </p>
          <button className="btn" disabled={unlink.isPending} onClick={() => confirm("Отвязать Telegram от клиента?") && unlink.mutate()}>
            Отвязать Telegram
          </button>
        </>
      )}
      {data && !data.telegram_linked && (
        <>
          <p className="hint">Отправьте клиенту ссылку: после нажатия «Start» в боте он начнёт получать уведомления.</p>
          {data.url ? (
            <div className="actions">
              <button className="btn primary" onClick={() => copy(data.url!)} aria-live="polite">
                {copied ? "Ссылка скопирована" : "Скопировать ссылку"}
              </button>
              <a className="btn" href={data.url} target="_blank" rel="noreferrer">
                Открыть
              </a>
            </div>
          ) : (
            <p className="hint">Telegram-бот не настроен. Подключите его в «Подключениях».</p>
          )}
        </>
      )}
      {unlink.error && <p className="err">{unlink.error.message}</p>}
    </section>
  );
}

function BlockBlock({ client }: { client: Card }) {
  const refresh = useRefresh();
  const block = useMutation({
    mutationFn: (reason: string) => api<Card>(`/clients/${client.id}/block`, { reason: reason || null }),
    onSuccess: refresh,
  });
  const unblock = useMutation({ mutationFn: () => api<Card>(`/clients/${client.id}/unblock`, {}), onSuccess: refresh });

  return (
    <section className="card">
      <h2>Блокировка</h2>
      {client.blocked_at ? (
        <>
          <p>
            <span className="badge">Заблокирован</span> {moment(client.blocked_at)}
          </p>
          {client.block_reason && <p className="quote">{client.block_reason}</p>}
          <p className="hint">Клиент не может записаться, перенести запись или встать в лист ожидания. Существующие записи остаются.</p>
          <button className="btn" disabled={unblock.isPending} onClick={() => unblock.mutate()}>
            Разблокировать
          </button>
        </>
      ) : (
        <form onSubmit={(e) => (e.preventDefault(), block.mutate(String(new FormData(e.currentTarget).get("reason")).trim()))}>
          <label>
            Причина (необязательно)
            <textarea name="reason" maxLength={500} placeholder="Не пришёл на запись дважды" />
          </label>
          <button className="btn" disabled={block.isPending} onClick={(e) => !confirm(`Заблокировать клиента «${client.name}»?`) && e.preventDefault()}>
            Заблокировать
          </button>
        </form>
      )}
      {(block.error ?? unblock.error) && <p className="err">{(block.error ?? unblock.error)!.message}</p>}
    </section>
  );
}

function DeleteBlock({ client }: { client: Card }) {
  const navigate = useNavigate();
  const refresh = useRefresh();
  const remove = useMutation({
    mutationFn: () => api(`/clients/${client.id}`, undefined, "DELETE"),
    onSuccess: async () => (await refresh(), navigate("/app/clients")),
  });

  return (
    <section className="card danger">
      <h2>Удаление</h2>
      <p className="hint">Имя, телефон, email, заметки и теги клиента стираются. История записей остаётся для аналитики. Отменить нельзя.</p>
      {remove.error && <p className="err">{remove.error.message}</p>}
      <button className="btn" disabled={remove.isPending} onClick={() => confirm(`Удалить клиента «${client.name}»?`) && remove.mutate()}>
        Удалить клиента
      </button>
    </section>
  );
}

function History({ records }: { records: ClientRecord[] }) {
  const queryClient = useQueryClient();
  const decide = useMutation({
    mutationFn: ({ id, action }: { id: number; action: "confirm" | "decline" }) => api(`/records/${id}/${action}`, {}),
    onSettled: () => Promise.all([queryClient.invalidateQueries({ queryKey: ["/clients"] }), queryClient.invalidateQueries({ queryKey: ["records"] })]),
  });

  return (
    <section>
      <h2>История визитов</h2>
      {records.length === 0 && <p className="hint">Записей пока нет.</p>}
      {decide.error && <p className="err">{decide.error.message}</p>}
      <ul className="bookings">
        {records.map((record) => {
          const [label, badge] = RECORD[record.status];
          return (
            <li key={record.id} className="bk">
              <b>{timeOf(record.starts_at)}</b>
              <span>
                {record.service} · {record.staff}
                <small>
                  {moment(record.starts_at)} · {money(record.price)}
                </small>
              </span>
              <span className={`badge ${badge}`}>{label}</span>
              {record.status === "pending" && (
                <div className="actions">
                  <button className="btn primary" disabled={decide.isPending} onClick={() => decide.mutate({ id: record.id, action: "confirm" })}>
                    Подтвердить
                  </button>
                  <button className="btn" disabled={decide.isPending} onClick={() => decide.mutate({ id: record.id, action: "decline" })}>
                    Отклонить
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}