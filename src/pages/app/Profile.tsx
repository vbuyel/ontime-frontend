import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api, formJson, upload, type ContactKey, type Contacts, type Location, type Media, type Role, type UserProfile } from "../../api";
import { Chips } from "../../components/Chips";
import { Field } from "../../components/Field";
import { Posts } from "../../components/profile/Posts";
import { Stats } from "../../components/profile/Stats";

type Tab = "posts" | "stats" | "contacts";

const TITLE: Record<Role, string> = { director: "Кабинет директора", manager: "Кабинет менеджера", master: "Мой профиль" };
const ROLE: Record<Role, string> = { director: "Директор", manager: "Менеджер", master: "Мастер" };
const TABS: [Tab, string][] = [
  ["posts", "Публикации"],
  ["stats", "Статистика"],
  ["contacts", "Контакты"],
];
const COUNTERS: [keyof UserProfile["counters"], string][] = [
  ["posts_count", "публикаций"],
  ["locations_count", "точек"],
  ["staff_count", "сотрудников"],
  ["records_month", "записей за месяц"],
  ["rating", "рейтинг"],
];
const https = (url: string) => (/^https?:\/\//.test(url) ? url : `https://${url}`);
const CONTACTS: [key: ContactKey, label: string, link: ((value: string) => string) | null][] = [
  ["phone", "Телефон", (value) => `tel:${value}`],
  ["email", "Email", (value) => `mailto:${value}`],
  ["telegram", "Telegram", (value) => `https://t.me/${value.replace(/^@/, "")}`],
  ["whatsapp", "WhatsApp", (value) => `https://wa.me/${value.replace(/\D/g, "")}`],
  ["instagram", "Instagram", (value) => `https://instagram.com/${value.replace(/^@/, "")}`],
  ["website", "Сайт", https],
  ["work_address", "Адрес", null],
];

const Avatar = ({ url, name }: { url: string | null; name: string }) =>
  url ? (
    <img className="avatar" src={url} alt="" />
  ) : (
    <span className="avatar" aria-hidden="true">
      {name.split(" ").map((word) => word[0]).join("").slice(0, 2)}
    </span>
  );

export function Profile() {
  const [locationId, setLocationId] = useState<number | null>(null);
  const [tab, setTab] = useState<Tab>("posts");
  const [editing, setEditing] = useState(false);
  // `location_id` recounts the header's counters for one point
  const profile = useQuery({
    queryKey: ["/profile/me", locationId],
    queryFn: () => api<UserProfile>(`/profile/me${locationId === null ? "" : `?location_id=${locationId}`}`),
    placeholderData: (previous) => previous,
  });
  const locations = useQuery({ queryKey: ["/locations"], queryFn: () => api<Location[]>("/locations") });
  const data = profile.data;
  if (profile.error) return <p className="err">{profile.error.message}</p>;
  if (!data) return null;

  const points: [number | null, string][] = [[null, data.role === "director" ? "Все точки" : "Все мои точки"], ...(locations.data ?? []).map((location): [number, string] => [location.id, location.name])];

  return (
    <>
      <h1>{TITLE[data.role]}</h1>
      {points.length > 2 && <Chips label="Точка" options={points} value={locationId} onChange={setLocationId} />}
      {editing ? <ProfileForm profile={data} onDone={() => setEditing(false)} /> : <Header profile={data} onEdit={() => setEditing(true)} />}
      <Chips label="Раздел" options={data.role === "master" ? TABS.filter(([key]) => key !== "stats") : TABS} value={tab} onChange={setTab} />
      {tab === "posts" && <Posts userId={data.user_id} canEdit={data.can_edit} locationId={locationId} locations={locations.data ?? []} />}
      {tab === "stats" && <Stats role={data.role} locationId={locationId} />}
      {tab === "contacts" && <ContactList contacts={data.contacts} />}
    </>
  );
}

function Header({ profile, onEdit }: { profile: UserProfile; onEdit: () => void }) {
  return (
    <section className="card profile">
      <Avatar url={profile.avatar_url} name={profile.full_name} />
      <div className="profile-main">
        <div className="card-head">
          <h2>{profile.full_name}</h2>
          {profile.can_edit && (
            <button className="btn" onClick={onEdit}>
              Редактировать
            </button>
          )}
        </div>
        <small>
          @{profile.username} · {ROLE[profile.role]}
        </small>
        {profile.role !== "director" && profile.locations.length > 0 && <small>Точки: {profile.locations.map((location) => location.name).join(", ")}</small>}
        <ul className="counters">
          {COUNTERS.map(([key, label]) => (
            <li key={key}>
              <b>{profile.counters[key]?.toLocaleString("ru-RU") ?? "—"}</b>
              <span>{label}</span>
            </li>
          ))}
        </ul>
        {profile.bio && <p>{profile.bio}</p>}
        {profile.status_text && <span className="badge ok">{profile.status_text}</span>}
      </div>
    </section>
  );
}

function ProfileForm({ profile, onDone }: { profile: UserProfile; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [avatar, setAvatar] = useState<Media>();
  const send = useMutation({ mutationFn: (file: File) => upload(file, "avatar"), onSuccess: setAvatar });
  const save = useMutation({
    mutationFn: (form: HTMLFormElement) => {
      const { username, bio, status_text, ...contacts } = formJson(form);
      const filled = Object.fromEntries(Object.entries(contacts).map(([key, value]) => [key, value || null]));
      return api("/profile/me", { username, bio, status_text, avatar_media_id: avatar?.media_id, contacts: filled }, "PATCH");
    },
    onSuccess: () => (queryClient.invalidateQueries({ queryKey: ["/profile/me"] }), onDone()),
  });
  const error = send.error ?? save.error;

  return (
    <form className="card" onSubmit={(e) => (e.preventDefault(), save.mutate(e.currentTarget))}>
      <h2>Редактирование профиля</h2>
      <div className="avatar-edit">
        <Avatar url={avatar?.url ?? profile.avatar_url} name={profile.full_name} />
        <label className="btn">
          {send.isPending ? "Загружаем…" : "Сменить фото"}
          <input type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && send.mutate(e.target.files[0])} />
        </label>
      </div>
      <Field label="Имя пользователя" name="username" defaultValue={profile.username} />
      <Field label="Статус" name="status_text" required={false} maxLength={80} placeholder="На точке до 20:00" defaultValue={profile.status_text} />
      <label>
        О себе
        <textarea name="bio" maxLength={300} defaultValue={profile.bio} />
      </label>
      <h3>Контакты</h3>
      <div className="pair">
        {CONTACTS.filter(([key]) => key !== "email").map(([key, label]) => (
          <Field key={key} label={label} name={key} required={false} defaultValue={profile.contacts[key] ?? ""} />
        ))}
      </div>
      {error && <p className="err">{error.message}</p>}
      <div className="actions">
        <button className="btn primary" disabled={save.isPending}>
          Сохранить
        </button>
        <button type="button" className="btn" onClick={onDone}>
          Отмена
        </button>
      </div>
    </form>
  );
}

function ContactList({ contacts }: { contacts: Contacts }) {
  const filled = CONTACTS.filter(([key]) => contacts[key]);

  return (
    <section className="card">
      <h2>Контактные данные</h2>
      {filled.length === 0 && <p>Контакты пока не заполнены.</p>}
      <ul className="contacts">
        {filled.map(([key, label, link]) => {
          const value = contacts[key]!;
          const href = link?.(value);
          const external = href?.startsWith("http");
          return (
            <li key={key}>
              <span>{label}</span>
              {href ? (
                <a href={href} target={external ? "_blank" : undefined} rel={external ? "noreferrer" : undefined}>
                  {value}
                </a>
              ) : (
                <b>{value}</b>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}