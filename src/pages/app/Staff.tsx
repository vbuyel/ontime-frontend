import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api, formJson, type Master, type Service } from "../../api";
import { Field } from "../../components/Field";
import { useCrud } from "../../useCrud";

export function Staff() {
  const staff = useCrud<Master>("/staff");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selected = staff.items.find((member) => member.id === selectedId);

  const submit = (form: HTMLFormElement) =>
    staff.save.mutate({ id: selected?.id, ...formJson(form) }, { onSuccess: (member) => setSelectedId(member.id) });
  const remove = (member: Master) =>
    confirm(`Удалить мастера «${member.name}»?`) && staff.remove.mutate(member.id, { onSuccess: () => setSelectedId(null) });

  return (
    <>
      <h1>Мастера</h1>
      <p className="hint">Кто принимает клиентов и какие услуги оказывает. Рабочие часы живут в Google Календаре мастера.</p>
      <div className="split">
        <div className="opts">
          {staff.items.map((member) => (
            <button
              key={member.id}
              className={`opt${member.id === selectedId ? " sel" : ""}`}
              onClick={() => setSelectedId(member.id)}
            >
              <span>{member.name}</span>
              {!member.is_active && <span className="badge off">Не принимает</span>}
            </button>
          ))}
          <button className="btn" onClick={() => setSelectedId(null)}>
            + Добавить мастера
          </button>
        </div>
        <section className="card">
          <form key={selected?.id ?? "new"} onSubmit={(e) => (e.preventDefault(), submit(e.currentTarget))}>
            <h2>{selected ? selected.name : "Новый мастер"}</h2>
            <Field label="Имя и фамилия" name="name" defaultValue={selected?.name} />
            <label className="check">
              <input type="checkbox" name="is_active" defaultChecked={selected?.is_active ?? true} /> Принимает клиентов
            </label>
            {staff.error && <p className="err">{staff.error.message}</p>}
            <div className="actions">
              <button className="btn primary" disabled={staff.save.isPending}>
                {selected ? "Сохранить" : "Добавить"}
              </button>
              {selected && (
                <button type="button" className="btn" onClick={() => remove(selected)}>
                  Удалить
                </button>
              )}
            </div>
          </form>
          {selected && (
            <>
              <StaffServices member={selected} />
              <Calendars member={selected} />
            </>
          )}
        </section>
      </div>
    </>
  );
}

function StaffServices({ member }: { member: Master }) {
  const queryClient = useQueryClient();
  const services = useCrud<Service>("/services");
  const save = useMutation({
    mutationFn: (ids: number[]) => api(`/staff/${member.id}/services`, ids, "PUT"),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/staff"] }),
  });
  const toggle = (id: number, on: boolean) =>
    save.mutate(on ? [...member.service_ids, id] : member.service_ids.filter((other) => other !== id));

  return (
    <>
      <h3>Услуги</h3>
      {services.items.length === 0 && <p>Сначала добавьте услуги в разделе «Услуги».</p>}
      {services.items.map((service) => (
        <label key={service.id} className="check">
          <input
            type="checkbox"
            checked={member.service_ids.includes(service.id)}
            disabled={save.isPending}
            onChange={(e) => toggle(service.id, e.target.checked)}
          />
          {service.title}
        </label>
      ))}
      {save.error && <p className="err">{save.error.message}</p>}
    </>
  );
}

/** Google keeps who the calendars are shared with, so the form is empty every time. */
function Calendars({ member }: { member: Master }) {
  const share = useMutation({ mutationFn: (form: HTMLFormElement) => api(`/staff/${member.id}/share`, formJson(form)) });

  return (
    <>
      <h3>Google Календарь</h3>
      {member.has_calendar ? (
        <>
          <p className="hint">
            У мастера два календаря. В «{member.name} · рабочие часы» добавьте события на время, когда мастер работает
            (можно повторяющиеся) — только в эти часы клиенты смогут записаться. В основном календаре появляются записи
            клиентов; личные события мастера там закрывают время для записи. Перенос или удаление записи в Google
            переносит или отменяет её, и клиент получает уведомление.
          </p>
          <div className="actions">
            <a className="btn" href="https://calendar.google.com/calendar/r" target="_blank" rel="noreferrer">
              Открыть Google Calendar
            </a>
          </div>
          <form onSubmit={(e) => (e.preventDefault(), share.mutate(e.currentTarget))}>
            <Field label="Google-почта мастера" name="email" type="email" />
            {share.error && <p className="err">{share.error.message}</p>}
            {share.isSuccess && <p className="ok">Доступ открыт, календари появятся у мастера в Google</p>}
            <div className="actions">
              <button className="btn" disabled={share.isPending}>
                {share.isPending ? "Открываем…" : "Открыть доступ"}
              </button>
            </div>
          </form>
        </>
      ) : (
        <p className="hint">Календари появятся, когда вы подключите Google Календарь в разделе «Подключения».</p>
      )}
    </>
  );
}
