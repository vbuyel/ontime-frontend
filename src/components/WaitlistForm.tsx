import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { api, formJson } from "../api";
import { day } from "../format";
import { Field, PhoneField, TimeSelect } from "./Field";

type Wish = { slug: string; serviceId: number; staffId: number | null; date: string };

export function WaitlistForm({ slug, serviceId, staffId, date }: Wish) {
  const [open, setOpen] = useState(false);
  const join = useMutation({
    mutationFn: (form: HTMLFormElement) => {
      const { email, phone, ...wish } = formJson(form);
      return api<{ telegram_link: string | null }>(`/public/${slug}/waitlist`, {
        ...wish,
        email: email || null,
        phone: `+375${phone}`,
        service_id: serviceId,
        staff_id: staffId,
        date,
      });
    },
  });

  if (join.data)
    return (
      <>
        <p className="ok">Готово! Если на {day(date)} освободится время, мы пришлём ссылку для записи.</p>
        {join.data.telegram_link && (
          <a className="btn primary" href={join.data.telegram_link} target="_blank" rel="noreferrer">
            Получать уведомления в Telegram
          </a>
        )}
      </>
    );
  if (!open)
    return (
      <>
        <p className="hint">Нет свободного времени — сообщить, если освободится?</p>
        <button className="btn" onClick={() => setOpen(true)}>
          Да, сообщить
        </button>
      </>
    );
  return (
    <form onSubmit={(e) => (e.preventDefault(), join.mutate(e.currentTarget))}>
      <p className="hint">В какое время {day(date)} вам удобно?</p>
      <div className="pair">
        <label>
          С
          <TimeSelect name="time_from" defaultValue="09:00" required />
        </label>
        <label>
          До
          <TimeSelect name="time_to" defaultValue="21:00" required />
        </label>
      </div>
      <Field label="Имя" name="name" autoComplete="given-name" />
      <PhoneField />
      <Field label="Email (необязательно)" name="email" type="email" autoComplete="email" required={false} />
      <label className="check">
        <input type="checkbox" name="consent" required /> Согласен на обработку персональных данных
      </label>
      {join.error && <p className="err">{join.error.message}</p>}
      <button className="btn primary" disabled={join.isPending}>
        Сообщить, когда освободится
      </button>
    </form>
  );
}
