# Log out everywhere, cancel a record, create a record by hand

Frontend part is done for all three tasks. **The backend needs the endpoints below.**
Until they exist, the pages show «Не найдено» (404) — the same as with `/clients`.

Errors come back as `{"detail": "<Russian text>"}` as usual; the frontend shows `detail` as is.
All endpoints require the session cookie (401 «Требуется вход» otherwise) and work only with the
records of the current user's organization (another organization's id → 404).

---

## 1. Log out on all devices

**Frontend:** «Настройки» → card «Сеансы» → button «Выйти на всех устройствах» (after a confirm dialog).
After a successful answer the frontend clears its cache and opens `/login`.

### `POST /api/auth/logout-all` → `204`

Body: `{}`. Invalidates **every** session of the current user, this one included, and deletes the cookie
(like `/auth/logout` does).

Sessions are stateless JWTs now (`issue_token`: `sub` + `exp`), so the server cannot "forget" them. Suggested way:

- add `sessions_valid_after` (timestamptz, nullable) to `User` (+ migration);
- `issue_token` also puts `iat` into the token;
- `user_from_token` raises `Unauthorized` when `iat < user.sessions_valid_after`;
- `logout-all` sets `user.sessions_valid_after = now()` and deletes the cookie.

(Any equivalent works, e.g. a `token_version` counter in the user and in the token.)
Please also bump it on a successful password change / reset, so a changed password logs everybody out too.

Errors: 401 only.

---

## 2. List of records (needed to cancel one)

Today there is only `GET /records/pending`. The new page «Записи» (`/app/records`) shows one day at a time.

### `GET /api/records?date=YYYY-MM-DD`

`date` is a calendar day in **Minsk** time (as everywhere in the app). Returns the records of that day, ordered by
`starts_at` ascending. Only live records: both confirmed and still-pending ones; cancelled/declined ones are gone
already (they are deleted), so nothing to filter.

**200**

```json
[
  {
    "id": 12,
    "starts_at": "2026-11-11T07:00:00Z",
    "ends_at": "2026-11-11T08:00:00Z",
    "service": "Стрижка",
    "staff": "Анна",
    "client_name": "Иван Петров",
    "client_phone": "+375291234567",
    "status": "confirmed"
  }
]
```

- `starts_at` / `ends_at`: UTC ISO, the frontend shows them in Minsk time.
- `status`: `"confirmed"` when `confirmed_at` is set, otherwise `"pending"` (the record still waits in «Заявки»).
- Empty day → `[]`. Wrong `date` → 422.

---

## 3. Cancel a record by the organization

**Frontend:** on «Записи» every record has a button «Отменить запись». Confirm dialog:
«Отменить запись … Клиент получит уведомление.» Then the list is reloaded.

### `POST /api/records/{record_id}/cancel` → `204`

Body: `{}`.

- Works for confirmed **and** pending records (a pending one can also be declined in «Заявки»; here it is the same as decline).
- Removes the record and its Google Calendar event, frees the slot (`_remove`), and publishes an event so the
  client is notified (Telegram/email, like on decline). It is the organization's cancellation, so the message should say
  that the **organization** cancelled it, not that the client did. The existing `RecordCancelled` is the client's own
  cancellation (`/public/bookings/{token}/cancel`); either reuse `RecordDeclined` or add a new
  `RecordCancelledByOrg` event, whichever fits the existing notification workflows better.
- Waitlist: freeing the slot should trigger the same waitlist notification as a client's cancellation.

Errors:

- 404 `{"detail": "Запись не найдена"}` — no such record in this organization;
- 409 `{"detail": "Запись уже прошла"}` — `starts_at` is in the past (past records are not cancelled).

---

## 4. Create a record by hand (by the organization)

**Frontend:** on «Записи» the button «Создать запись» opens a card: service → master (or any master) → date and time
→ client (name, phone, optional email). The free times come from the **existing** public endpoints
(`GET /api/public/{slug}/staff`, `GET /api/public/{slug}/slots`, the organization's own `slug` from `/auth/me`),
so no new endpoint is needed for slots.

### `POST /api/records` → `201`

```json
{
  "service_id": 3,
  "staff_id": 7,
  "starts_at": "2026-11-11T11:00:00Z",
  "name": "Иван Петров",
  "phone": "+375291234567",
  "email": null
}
```

| Field        | Type            | Rule                                                      |
|--------------|-----------------|-----------------------------------------------------------|
| `service_id` | int             | service of this organization, active                      |
| `staff_id`   | int             | master of this organization who does this service         |
| `starts_at`  | aware datetime  | a free slot (same check as a public booking)              |
| `name`       | string          | not empty                                                 |
| `phone`      | string          | `^\+375[0-9]{9}$`                                         |
| `email`      | string or null  | valid email if given                                      |

Same as `BookingService.book(...)` with these differences:

- the record is created **already confirmed** (`confirmed_at = now`, no `confirm_by`, it does not go to «Заявки»);
- the owner is not notified about his own action (no «новая заявка» message);
- the client is upserted by phone (`clients.upsert`) like in a public booking; `marketing` consent is **not** given
  (the client did not tick anything) — keep it as is;
- the client gets the usual confirmation message with the link to move/cancel the record **if** they have
  a contact (email or a Telegram link) — a phone-only client gets nothing, that's fine.

**201** returns the created record in the same shape as an item of `GET /records` (section 2):

```json
{
  "id": 13,
  "starts_at": "2026-11-11T11:00:00Z",
  "ends_at": "2026-11-11T12:00:00Z",
  "service": "Стрижка",
  "staff": "Анна",
  "client_name": "Иван Петров",
  "client_phone": "+375291234567",
  "status": "confirmed"
}
```

Errors (the form shows `detail` and reloads the free times):

- 409 `{"detail": "Это время уже занято"}` — the slot was taken in the meantime (same error as in a public booking);
- 404 `{"detail": "Услуга не найдена"}` / `{"detail": "Мастер не найден"}`;
- 422 — invalid phone/email/empty name.

---

## Summary of what to add

| Method | Path                          | Purpose                                   |
|--------|-------------------------------|-------------------------------------------|
| POST   | `/api/auth/logout-all`        | invalidate all sessions of the user       |
| GET    | `/api/records?date=`          | records of one day (new)                  |
| POST   | `/api/records/{id}/cancel`    | cancel a record by the organization       |
| POST   | `/api/records`                | create a confirmed record by hand         |

`GET /api/records/pending`, `POST /api/records/{id}/confirm` and `/decline` stay as they are.