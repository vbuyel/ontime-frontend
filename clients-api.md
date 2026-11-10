# Список клиентов и экспорт в CSV (ТЗ 4.2.14)

Frontend part is done: the «Клиенты» page (`/app/clients`) and the «Экспорт в CSV» button. The page shows
whatever `GET /api/clients` returns. **The endpoint does not exist yet — this file is what the backend needs to add.**

Errors come back as `{"detail": "<Russian text>"}`, so the existing `api()` helper turns them into
`ApiError(status, detail)`. The page shows `error.message` as is.

## What is needed from the backend

One endpoint. The `clients` service already exists, it only has no route and no response schema.

### `GET /api/clients`

Requires the session cookie. No query parameters.

Returns **all** clients of the owner's organization, newest first (`created_at` descending, then `id` descending).
There is no pagination on purpose: the frontend builds the CSV from this one response, so it needs the whole list.

**200**

```json
[
  {
    "id": 12,
    "name": "Иван Петров",
    "phone": "+375291234567",
    "email": "ivan@example.by",
    "created_at": "2026-10-01T09:30:00Z"
  },
  {
    "id": 11,
    "name": "Анна Сидорова",
    "phone": "+375447654321",
    "email": null,
    "created_at": "2026-09-28T17:05:00Z"
  }
]
```

| Field        | Type               | Meaning                                                                         |
|--------------|--------------------|---------------------------------------------------------------------------------|
| `id`         | int                | Client id                                                                       |
| `name`       | string             | Name as the client typed it when booking                                        |
| `phone`      | string             | `+375` and 9 digits, the same format the booking form validates                 |
| `email`      | string \| null     | `null` when the client did not give one. Send `null`, not an empty string       |
| `created_at` | ISO datetime (UTC) | When the client was first added. The frontend shows it as a date in Minsk time  |

An organization without clients returns `[]` (200, not 404).

| Status | `detail`          | When       |
|--------|-------------------|------------|
| 401    | «Требуется вход»  | No session |

Only the owner's own organization may be returned: never a client of another organization.

```ts
export type Client = { id: number; name: string; phone: string; email: string | null; created_at: string };

const clients = await api<Client[]>("/clients");
```

## What is needed from the frontend

Nothing is requested from the backend for the export itself.

- The page loads `GET /api/clients` once when it opens and shows the table: name, phone, email, date added.
- «Экспорт в Excel» and «Экспорт в CSV» build the file in the browser from the same list and download
  `clients-YYYY-MM-DD.xlsx` / `clients-YYYY-MM-DD.csv` (the date is today in Minsk). Both buttons are disabled while the
  list is empty.
- Excel file: one sheet «Клиенты», bold header row frozen, column widths set, «Добавлен» is a real date shown as
  `дд.мм.гггг` (Minsk time), the phone is text so the plus is kept.
- CSV format: UTF-8 with BOM, `;` as the separator, `CRLF` line ends, every cell in quotes. Header row:
  `Имя;Телефон;Email;Добавлен`. The date is `дд.мм.гггг` in Minsk time. Cells that start with `=`, `+`, `-`
  or `@` get a leading `'` so a spreadsheet cannot run them as formulas.

## Notes

- If the list gets large (thousands of clients), the response is still fine for this page. If it ever becomes a problem,
  agree on `GET /api/clients/export.csv` before adding pagination, because the export needs everything.
- Not part of this task (they are separate use cases in 4.2.14): client tags and notes, blocking a client.
  The response will get new fields later; the frontend ignores fields it does not know.