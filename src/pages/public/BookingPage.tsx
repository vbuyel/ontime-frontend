import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { ApiError, api, formJson, type PublicOrg, type Service, type Slot, type Staff } from "../../api";
import { AiAdmin } from "../../components/AiAdmin";
import { BusinessCard } from "../../components/BusinessCard";
import { Field, PhoneField } from "../../components/Field";
import { PublicReviews } from "../../components/PublicReviews";
import { SlotPicker, useSlots } from "../../components/SlotPicker";
import { WaitlistForm } from "../../components/WaitlistForm";
import { dayOf, minskDate, price, timeOf } from "../../format";
import { getDemoPublicOrg } from "../../catalog";

const STEPS = ["Услуга", "Мастер и время", "Контакты"];

export function BookingPage() {
  const { slug } = useParams() as { slug: string };
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [step, setStep] = useState(0);
  const [service, setService] = useState<Service | null>(null);
  const [staffId, setStaffId] = useState<number | null>(null);
  const [date, setDate] = useState(minskDate);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [demoSubmitted, setDemoSubmitted] = useState(false);
  const demoOrg = getDemoPublicOrg(slug);

  const org = useQuery({
    queryKey: ["public", slug],
    queryFn: () => demoOrg ?? api<PublicOrg>(`/public/${slug}`),
    retry: false,
  });
  const demoStaffIds = org.data?.is_demo ? org.data.staff.map((member) => member.id) : undefined;
  const staff = useQuery({
    queryKey: ["staff", slug, service?.id],
    queryFn: () => org.data?.is_demo
      ? Promise.resolve(org.data.staff.filter((member) => member.service_ids.includes(service!.id)).map(({ id, name }) => ({ id, name })))
      : api<Staff[]>(`/public/${slug}/staff?service_id=${service!.id}`),
    enabled: service !== null && Boolean(org.data),
  });
  const slots = useSlots(slug, service?.id, staffId, date, demoStaffIds);
  const book = useMutation({
    mutationFn: (form: HTMLFormElement) => {
      const { name, email, phone, marketing } = formJson(form);
      return api<{ token: string }>(`/public/${slug}/bookings`, {
        name,
        marketing,
        email: email || null,
        phone: `+375${phone}`,
        service_id: service!.id,
        staff_id: slot!.staff_id,
        starts_at: slot!.starts_at,
      });
    },
    onSuccess: ({ token }) => navigate(`/b/${slug}/done/${token}`),
    onError: () => queryClient.invalidateQueries({ queryKey: ["slots", slug] }),
  });

  // Waitlist deep link `?service=&staff=&date=&time=`: preselect everything and jump to the contacts step.
  const [params, setParams] = useSearchParams();
  useEffect(() => {
    const wanted = org.data?.services.find((item) => String(item.id) === params.get("service"));
    if (!wanted) return;
    setService(wanted);
    setStaffId(params.has("staff") ? Number(params.get("staff")) : null);
    setDate(params.get("date") ?? minskDate());
    setStep(1);
  }, [org.data]);
  useEffect(() => {
    if (!slots.data || !params.has("time")) return;
    const freed = slots.data.find((item) => timeOf(item.starts_at) === params.get("time"));
    if (freed) (setSlot(freed), setStep(2));
    setParams({}, { replace: true });
  }, [slots.data]);

  if (org.isPending) return <main className="booking wide"><section className="card booking-error"><p>Загружаем страницу организации…</p></section></main>;
  if (org.isError) {
    const notFound = org.error instanceof ApiError && org.error.status === 404;
    return (
      <main className="booking wide">
        <section className="card booking-error">
          <Link className="booking-error-logo" to="/">On<b>Time</b></Link>
          <div className="booking-error-icon" aria-hidden="true">!</div>
          <h1>{notFound ? "Организация не найдена" : "Не удалось открыть страницу"}</h1>
          <p>{notFound
            ? "Возможно, ссылка устарела или организация больше не публикует страницу записи."
            : "Не удалось загрузить данные организации. Проверьте подключение и попробуйте ещё раз."}</p>
          <div className="actions">
            <button className="btn" onClick={() => org.refetch()}>Попробовать снова</button>
            <Link className="btn primary" to="/catalog">В каталог</Link>
            <Link className="btn" to="/">На главную</Link>
          </div>
        </section>
      </main>
    );
  }

  const { services, ai_voice } = org.data;
  const staffName = (id: number) => staff.data?.find((member) => member.id === id)?.name ?? "Любой мастер";
  const chip = (selected: boolean) => `chip${selected ? " sel" : ""}`;

  return (
    <main className="booking wide">
      <BusinessCard org={org.data} />
      {org.data.is_demo && (
        <p className="notice demo-notice" role="note">
          Демонстрационная карточка. Услуги и свободное время показаны для примера; реальная запись не создаётся.
        </p>
      )}

      <div className="flow">
        <nav className="flow-steps" aria-label="Шаги записи">
          {STEPS.map((label, index) => (
            <button
              key={label}
              type="button"
              className={index < step ? "done" : undefined}
              aria-current={index === step ? "step" : undefined}
              disabled={(index === 1 && !service) || (index === 2 && !slot)}
              onClick={() => setStep(index)}
            >
              {label}
            </button>
          ))}
        </nav>

        <section className="card">
          {step === 0 && (
            <div className="opts">
              {services.map((item) => (
                <button
                  key={item.id}
                  className={`opt${item.id === service?.id ? " sel" : ""}`}
                  onClick={() => (setService(item), setStaffId(null), setSlot(null), setStep(1))}
                >
                  <span>
                    {item.title}
                    <small>{price(item)}</small>
                  </span>
                </button>
              ))}
              {services.length === 0 && <p>Онлайн-запись пока недоступна.</p>}
            </div>
          )}

          {step === 1 && service && (
            <>
              <div className="lbl">Мастер</div>
              <div className="chips">
                <button className={chip(staffId === null)} onClick={() => (setStaffId(null), setSlot(null))}>
                  Любой мастер
                </button>
                {staff.data?.map((member) => (
                  <button
                    key={member.id}
                    className={chip(staffId === member.id)}
                    onClick={() => (setStaffId(member.id), setSlot(null))}
                  >
                    {member.name}
                  </button>
                ))}
              </div>
              <SlotPicker
                slug={slug}
                serviceId={service.id}
                staffId={staffId}
                date={date}
                onDate={setDate}
                slot={slot}
                onSlot={setSlot}
                demoStaffIds={demoStaffIds}
                empty={
                  <WaitlistForm
                    key={`${service.id}-${staffId}-${date}`}
                    slug={slug}
                    serviceId={service.id}
                    staffId={staffId}
                    date={date}
                  />
                }
              />
              <div className="actions">
                <button className="btn" onClick={() => setStep(0)}>
                  Назад
                </button>
                <button className="btn primary" disabled={!slot} onClick={() => setStep(2)}>
                  Продолжить →
                </button>
              </div>
            </>
          )}

          {step === 2 && service && slot && (
            demoSubmitted ? (
              <div className="demo-booking-result" role="status">
                <h2>Демонстрация завершена</h2>
                <p>Вы прошли шаги выбора услуги, мастера и времени. Данные не отправлялись, реальная запись в календаре не создавалась.</p>
                <button className="btn primary" onClick={() => { setDemoSubmitted(false); setStep(0); setService(null); setSlot(null); }}>
                  Вернуться к услугам
                </button>
              </div>
            ) : (
            <form onSubmit={(e) => {
              e.preventDefault();
              if (org.data.is_demo) setDemoSubmitted(true);
              else book.mutate(e.currentTarget);
            }}>
              <div className="sum">
                <span>
                  <b>{service.title}</b> · {staffName(slot.staff_id)}
                </span>
                <span>
                  {dayOf(slot.starts_at)} в {timeOf(slot.starts_at)} · {price(service)}
                </span>
              </div>
              <Field label="Имя" name="name" autoComplete="given-name" />
              <PhoneField />
              <Field label="Email (необязательно)" name="email" type="email" autoComplete="email" required={false} />
              <label className="check">
                <input type="checkbox" name="consent" required /> Согласен на обработку персональных данных
              </label>
              <label className="check">
                <input type="checkbox" name="marketing" /> Получать акции и новости
              </label>
              {book.error && <p className="err">{book.error.message}</p>}
              <div className="actions">
                <button type="button" className="btn" onClick={() => setStep(1)}>
                  Назад
                </button>
                <button className="btn primary" disabled={book.isPending}>
                  Записаться
                </button>
              </div>
            </form>
            )
          )}
        </section>
      </div>
      {!org.data.is_demo && <>
        <PublicReviews slug={slug} />
        <AiAdmin slug={slug} voice={ai_voice} />
      </>}
    </main>
  );
}