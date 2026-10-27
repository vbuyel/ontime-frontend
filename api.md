# API for the frontend

New backend endpoints. All errors come back as `{"detail": "<Russian text>"}`, so the existing `api()` helper turns
them into `ApiError(status, detail)`. Show `error.message` as is.

## Смена email и пароля владельца

Feature: on the organization settings page, the owner can change the login email and/or password.
Nothing changes right away. The backend emails a confirmation link to the **current** address, and the
change applies only when the owner opens that link.

### 1. Request the change (settings page)

`POST /api/auth/change-request`. Requires the session cookie.

```json
{
  "current_password": "секрет123",
  "email": "new@example.by",
  "password": "новый-пароль"
}
```

| Field              | Type            | Notes                                                       |
|--------------------|-----------------|-------------------------------------------------------------|
| `current_password` | string, required | Current password                                           |
| `email`            | string \| omitted | New email. Omit it, or send the current one, to keep it   |
| `password`         | string \| omitted | New password, at least 8 characters. Omit it to keep it   |

Send at least one of `email` / `password`.

**204**: the email was sent. Show something like: «Мы отправили письмо на {me.email}. Перейдите по ссылке из
письма, чтобы подтвердить изменения. Ссылка действует 1 час.»

| Status | `detail`                                             | When                                     |
|--------|------------------------------------------------------|------------------------------------------|
| 400    | «Неверный текущий пароль»                            | `current_password` is wrong              |
| 400    | «Укажите новый email или новый пароль»               | Nothing to change                        |
| 409    | «Пользователь с таким email уже зарегистрирован»     | The new email belongs to another account |
| 401    | «Требуется вход»                                     | No session                               |
| 422    | «Проверьте правильность заполнения полей»            | Invalid email, or password under 8 chars |
| 400    | «Почтовый сервер … недоступен или отклонил письмо»   | SMTP failure                             |

```ts
await api("/auth/change-request", { current_password, email: email || undefined, password: password || undefined });
```

### 2. Confirm the change (new public page)

The email links to **`/confirm-change?token=<token>`** in the SPA. This route does **not** exist yet: add it
next to `/reset` in `src/router.tsx`. It must work without a session, because the owner may open the email on
another device.

On load, read `token` from the query string (`new URLSearchParams(location.search).get("token")`; the token may
contain `=`) and call:

`POST /api/auth/change`. No session needed.

```json
{ "token": "<token from the link>" }
```

**204**: the changes are applied. Show «Данные для входа изменены» and a link to `/login`.
The current session cookie stays valid. If the owner is signed in, reload `GET /api/auth/me` so the new email shows.

| Status | `detail`                                          | When                                                       |
|--------|---------------------------------------------------|------------------------------------------------------------|
| 400    | «Ссылка недействительна или устарела»             | Tampered link, older than 1 hour, or already used once     |
| 409    | «Пользователь с таким email уже зарегистрирован»  | Someone took the new email between request and confirmation |

Notes:
- A link works **once**. After it is applied, or after any later change of email or password, it returns 400.
- If the owner submits the form twice, each email holds its own link. Whichever link is opened first wins,
  and the other one stops working.
- The new email is not verified separately. It is used for login and future emails as soon as the change is confirmed.

## Аналитика

A new «Аналитика» page in the app (`/app/…`), as shown in the landing example: a Сегодня / Неделя / Месяц toggle,
four tiles and a load bar per master.

`GET /api/analytics?period=day|week|month`. Requires the session cookie. `period` defaults to `day`.

| `period` | Range (Europe/Minsk)                                   | Toggle   |
|----------|--------------------------------------------------------|----------|
| `day`    | Today 00:00 to tomorrow 00:00                          | Сегодня  |
| `week`   | This week, Monday 00:00 to next Monday 00:00           | Неделя   |
| `month`  | This month, the 1st 00:00 to the 1st of next month     | Месяц    |

The week and month include records that are still to come.

**200**

```json
{
  "starts_at": "2030-01-13T21:00:00Z",
  "ends_at": "2030-01-20T21:00:00Z",
  "records": 2,
  "revenue": "90.00",
  "new_clients": 1,
  "load": 12,
  "staff": [
    { "staff_id": 1, "name": "Оксана", "records": 2, "booked_min": 120, "working_min": 960, "load": 12 },
    { "staff_id": 2, "name": "Ольга", "records": 0, "booked_min": 0, "working_min": null, "load": null }
  ]
}
```

| Field         | Type           | Tile / meaning                                                                         |
|---------------|----------------|----------------------------------------------------------------------------------------|
| `starts_at`, `ends_at` | ISO datetime (UTC) | The period. `ends_at` is exclusive. To label it, show the dates in Minsk time |
| `records`     | int            | «записей». Records starting in the period, including ones the owner has not confirmed yet. Cancelled and declined records are not counted |
| `revenue`     | decimal string | «выручка». The sum of the services' **current** prices. Format it as `45 BYN` / `1,5 BYN` |
| `new_clients` | int            | «новых клиентов». Clients added during the period. Show it as `+7` |
| `load`        | int \| null    | «загрузка персонала», in %. `null` when no master's working hours are known: show `—` |
| `staff`       | array          | The load bars, ordered by id. Active masters, plus inactive ones who have records in the period |

`staff[]`:

| Field         | Type        | Meaning                                                                            |
|---------------|-------------|------------------------------------------------------------------------------------|
| `staff_id`    | int         | Master id                                                                          |
| `name`        | string      | Master name                                                                        |
| `records`     | int         | The master's records in the period                                                 |
| `booked_min`  | int         | Minutes those records take                                                         |
| `working_min` | int \| null | Working minutes from the master's «рабочие часы» Google calendar                  |
| `load`        | int \| null | `booked_min / working_min` in % (a bar of `load / 100`). It can exceed 100 when records fall outside working hours, so clamp the bar width, not the number |

`working_min` and `load` are `null` when the master has no Google calendar, Google is not connected, or Google
could not be read just now. Show `—` with an empty bar, and optionally the hint «Подключите Google Календарь,
чтобы видеть загрузку». Records, revenue and new clients still come back in that case.

| Status | `detail`                                   | When                          |
|--------|--------------------------------------------|-------------------------------|
| 401    | «Требуется вход»                           | No session                    |
| 422    | «Проверьте правильность заполнения полей»  | `period` is not one of the three |

```ts
export type MasterLoad = {
  staff_id: number; name: string; records: number;
  booked_min: number; working_min: number | null; load: number | null;
};
export type Analytics = {
  starts_at: string; ends_at: string; records: number; revenue: string;
  new_clients: number; load: number | null; staff: MasterLoad[];
};

const data = await api<Analytics>(`/analytics?period=${period}`);
```

Notes:
- Working hours are read live from Google, so the request can take a second. Show the previous numbers or a skeleton
  while it loads, and do not refetch more often than when the toggle changes or the page opens.
- Revenue follows today's prices: if the owner changes a service price, past periods change too.
