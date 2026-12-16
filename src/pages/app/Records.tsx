import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api, formJson, type Me, type OrgRecord, type Service, type Slot, type Staff } from "../../api";
import { Field, PhoneField } from "../../components/Field";
import { SlotPicker } from "../../components/SlotPicker";
import { dayOf, minskDate, price, timeOf } from "../../format";

/** YYYY-MM-DD shifted by whole days (calendar arithmetic, so no time-zone surprises). */
const shift = (date: string, by: number) => new Date(Date.parse(`${date}T00:00:00Z`) + by * 86_400_000).toISOString().slice(0, 10);

/** Everything that is already booked, one day at a time; the owner can cancel a record or create one by hand. */
export function Records() {
  const queryClient = useQueryClient();
  const [date, setDate] = useState(minskDate);
  const [creating, setCreating] = useState(false);
  const records = useQuery({
    queryKey: ["records", "day", date],
    queryFn: () => api<OrgRecord[]>(`/records?date=${date}`),
    refetchInterval: 60_000,
  });
  const cancel = useMutation({
    mutationFn: (id: number) => api(`/records/${id}/cancel`, {}),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["records"] }),
  });
  const ask = (record: OrgRecord) =>
    confirm(`Отменить запись ${record.client_name} на ${dayOf(record.starts_at)} в ${timeOf(record.starts_at)}? Клиент получит уведомление.`) &&
    cancel.mutate(record.id);

  return (
    <>
      <h1>Записи</h1>
      <div className="export">
        <div className="daynav">
          <button className="btn" aria-label="Предыдущий день" onClick={() => setDate(shift(date, -1))}>
            ‹
          </button>
          <input type="date" aria-label="Дата" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
          <button className="btn" aria-label="Следующий день" onClick={() => setDate(shift(date, 1))}>
            ›
          </button>
          <button className="btn" disabled={date === minskDate()} onClick={() => setDate(minskDate())}>
            Сегодня
          </button>
        </div>
        <div className="actions">
          <button className="btn primary" onClick={() => setCreating(!creating)}>
            {creating ? "Закрыть" : "Создать запись"}
          </button>
        </div>
      </div>

      {creating && (
        <NewRecord
          onCreated={(record) => {
            setCreating(false);
            setDate(new Date(record.starts_at).toLocaleDateString("sv-SE", { timeZone: "Europe/Minsk" }));
            queryClient.invalidateQueries({ queryKey: ["records"] });
          }}
        />
      )}

      {cancel.isError && <p className="err">{cancel.error.message}</p>}
      {records.isError && <p className="err">{records.error.message}</p>}
      {records.isSuccess && records.data.length === 0 && <p>На этот день записей нет.</p>}
      <ul className="bookings">
        {records.data?.map((record) => (
          <li key={record.id} className="bk">
            <b>{timeOf(record.starts_at)}</b>
            <span>
              {record.client_name} <a href={`tel:${record.client_phone}`}>{record.client_phone}</a>
              <small>
                {record.service} · {record.staff} · до {timeOf(record.ends_at)}
              </small>
            </span>
            <span className={`badge${record.status === "confirmed" ? " ok" : " off"}`}>
              {record.status === "confirmed" ? "Подтверждена" : "Ожидает"}
            </span>
            <div className="actions">
              <button className="btn" disabled={cancel.isPending} onClick={() => ask(record)}>
                Отменить запись
              </button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Same steps as the public page (service → master and time → contacts), but the record is created by the organization. */
function NewRecord({ onCreated }: { onCreated: (record: OrgRecord) => void }) {
  const me = useQuery({ queryKey: ["me"], queryFn: () => api<Me>("/auth/me") });
  const slug = me.data?.organization?.slug ?? "";
  const services = useQuery({ queryKey: ["/services"], queryFn: () => api<Service[]>("/services") });
  const [service, setService] = useState<Service | null>(null);
  const [staffId, setStaffId] = useState<number | null>(null);
  const [date, setDate] = useState(minskDate);
  const [slot, setSlot] = useState<Slot | null>(null);
  const staff = useQuery({
    queryKey: ["staff", slug, service?.id],
    queryFn: () => api<Staff[]>(`/public/${slug}/staff?service_id=${service!.id}`),
    enabled: service !== null && slug !== "",
  });
  const queryClient = useQueryClient();
  const create = useMutation({
    mutationFn: (form: HTMLFormElement) => {
      const { name, email, phone } = formJson(form);
      return api<OrgRecord>("/records", {
        service_id: service!.id,
        staff_id: slot!.staff_id,
        starts_at: slot!.starts_at,
        name,
        phone: `+375${phone}`,
        email: email || null,
      });
    },
    onSuccess: onCreated,
    onError: () => queryClient.invalidateQueries({ queryKey: ["slots", slug] }),
  });
  const chip = (selected: boolean) => `chip${selected ? " sel" : ""}`;
  const active = services.data?.filter((item) => item.is_active) ?? [];

  return (
    <form className="card new-record" onSubmit={(e) => (e.preventDefault(), slot && create.mutate(e.currentTarget))}>
      <h2>Новая запись</h2>
      <label>
        Услуга
        <select
          value={service?.id ?? ""}
          required
          onChange={(e) => (setService(active.find((item) => item.id === Number(e.target.value)) ?? null), setStaffId(null), setSlot(null))}
        >
          <option value="" disabled>
            Выберите услугу
          </option>
          {active.map((item) => (
            <option key={item.id} value={item.id}>
              {item.title} — {price(item)}
            </option>
          ))}
        </select>
      </label>
      {services.isSuccess && active.length === 0 && <p className="hint">Сначала добавьте услугу.</p>}
      {service && (
        <>
          <div className="lbl">Мастер</div>
          <div className="chips">
            <button type="button" className={chip(staffId === null)} onClick={() => (setStaffId(null), setSlot(null))}>
              Любой мастер
            </button>
            {staff.data?.map((member) => (
              <button type="button" key={member.id} className={chip(staffId === member.id)} onClick={() => (setStaffId(member.id), setSlot(null))}>
                {member.name}
              </button>
            ))}
          </div>
          <SlotPicker slug={slug} serviceId={service.id} staffId={staffId} date={date} onDate={setDate} slot={slot} onSlot={setSlot} />
        </>
      )}
      {slot && (
        <>
          <h3>Клиент</h3>
          <Field label="Имя" name="name" autoComplete="off" />
          <PhoneField />
          <Field label="Email (необязательно)" name="email" type="email" required={false} autoComplete="off" />
        </>
      )}
      {create.error && <p className="err">{create.error.message}</p>}
      <button className="btn primary" disabled={!slot || create.isPending}>
        Создать запись
      </button>
    </form>
  );
}