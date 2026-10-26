import { useState } from "react";
import { formJson, type Service } from "../../api";
import { Field } from "../../components/Field";
import { price } from "../../format";
import { useCrud } from "../../useCrud";

export function Services() {
  const services = useCrud<Service>("/services");
  const [editing, setEditing] = useState<Service | null>(null);

  const submit = (form: HTMLFormElement) =>
    services.save.mutate({ id: editing?.id, ...formJson(form) }, { onSuccess: () => setEditing(null) });
  const remove = (service: Service) =>
    confirm(`Удалить услугу «${service.title}»?`) &&
    services.remove.mutate(service.id, { onSuccess: () => setEditing(null) });

  return (
    <>
      <h1>Услуги</h1>
      <p className="hint">То, на что клиенты записываются на вашей странице.</p>
      <div className="split">
        <div className="opts">
          {services.items.map((service) => (
            <button
              key={service.id}
              className={`opt${editing?.id === service.id ? " sel" : ""}`}
              onClick={() => setEditing(service)}
            >
              <span>
                {service.title}
                <small>{price(service)}</small>
              </span>
              {!service.is_active && <span className="badge off">Отключена</span>}
            </button>
          ))}
          {services.items.length === 0 && <p>Добавьте первую услугу — клиенты увидят её на странице записи.</p>}
        </div>
        <form className="card" key={editing?.id ?? "new"} onSubmit={(e) => (e.preventDefault(), submit(e.currentTarget))}>
          <h2>{editing ? "Изменить услугу" : "Новая услуга"}</h2>
          <Field label="Название" name="title" defaultValue={editing?.title} />
          <Field
            label="Длительность, мин"
            name="duration_min"
            type="number"
            min={5}
            step={5}
            defaultValue={editing?.duration_min ?? 60}
          />
          <Field label="Цена, BYN" name="price" type="number" min={0} step="0.01" defaultValue={editing?.price} />
          <label className="check">
            <input type="checkbox" name="is_active" defaultChecked={editing?.is_active ?? true} /> Доступна для записи
          </label>
          {services.error && <p className="err">{services.error.message}</p>}
          <div className="actions">
            <button className="btn primary" disabled={services.save.isPending}>
              {editing ? "Сохранить" : "Добавить"}
            </button>
            {editing && (
              <>
                <button type="button" className="btn" onClick={() => setEditing(null)}>
                  Отмена
                </button>
                <button type="button" className="btn" onClick={() => remove(editing)}>
                  Удалить
                </button>
              </>
            )}
          </div>
        </form>
      </div>
    </>
  );
}
