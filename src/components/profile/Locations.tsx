import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api, formJson, type Location } from "../../api";
import { phoneDigits } from "../../format";
import { Field, PhoneField } from "../Field";

/** Director only: the list of points with add / edit / delete (`/api/locations`). */
export function Locations({ onDeleted }: { onDeleted: (id: number) => void }) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Location | "new" | null>(null);
  const locations = useQuery({ queryKey: ["/locations"], queryFn: () => api<Location[]>("/locations") });
  // points feed the header counters and every chart too
  const refresh = () => Promise.all(["/locations", "/profile/me", "/analytics/charts", "/analytics/locations"].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
  const remove = useMutation({
    mutationFn: (id: number) => api(`/locations/${id}`, undefined, "DELETE"),
    onSuccess: (_, id) => (onDeleted(id), refresh()),
  });

  return (
    <div className="stack">
      {!editing && (
        <div className="actions">
          <button className="btn" onClick={() => setEditing("new")}>
            + Добавить точку
          </button>
        </div>
      )}
      {editing && (
        <LocationForm
          key={editing === "new" ? "new" : editing.id}
          location={editing === "new" ? undefined : editing}
          onDone={() => (setEditing(null), refresh())}
          onCancel={() => setEditing(null)}
        />
      )}
      {(locations.error ?? remove.error) && <p className="err">{(locations.error ?? remove.error)!.message}</p>}
      {locations.data?.length === 0 && <p>Точек пока нет — добавьте первую.</p>}
      <ul className="places">
        {locations.data?.map((location) => (
          <li key={location.id} className="card place">
            <div>
              <h2>{location.name}</h2>
              <p>{location.address}</p>
              {location.phone && <small>{location.phone}</small>}
            </div>
            <div className="actions">
              <button className="btn" onClick={() => setEditing(location)}>
                Изменить
              </button>
              <button className="btn" disabled={remove.isPending} onClick={() => confirm(`Удалить точку «${location.name}»?`) && remove.mutate(location.id)}>
                Удалить
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function LocationForm({ location, onDone, onCancel }: { location?: Location; onDone: () => void; onCancel: () => void }) {
  const save = useMutation({
    mutationFn: (form: HTMLFormElement) => {
      const { phone, ...rest } = formJson(form) as Record<string, string>;
      const body = { ...rest, phone: `+375${phone}` };
      return location ? api(`/locations/${location.id}`, body, "PATCH") : api("/locations", body);
    },
    onSuccess: onDone,
  });
  return (
    <form className="card" onSubmit={(e) => (e.preventDefault(), save.mutate(e.currentTarget))}>
      <h2>{location ? "Изменить точку" : "Новая точка"}</h2>
      <Field label="Название" name="name" maxLength={80} defaultValue={location?.name} placeholder="Филиал Немига" />
      <Field label="Адрес" name="address" defaultValue={location?.address} placeholder="г. Минск, ул. Немига, 5" />
      <PhoneField defaultValue={phoneDigits(location?.phone ?? "")} />
      {save.error && <p className="err">{save.error.message}</p>}
      <div className="actions">
        <button className="btn primary" disabled={save.isPending}>
          {location ? "Сохранить" : "Добавить"}
        </button>
        <button type="button" className="btn" onClick={onCancel}>
          Отмена
        </button>
      </div>
    </form>
  );
}