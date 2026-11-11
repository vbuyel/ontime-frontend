# Organization address and phone at signup

The frontend part is done: the signup form on the landing page (`public/landing.html`, block `#signup`) has two new
required fields, **"Адрес" (address)** and **"Телефон организации" (organization phone)**.
**The backend has to accept and store them.**

Errors come back as `{"detail": "<Russian text>"}` as usual; the form shows `detail` as is.

## What the backend needs to do

### 1. `POST /api/auth/signup` — two new fields

Add them to `SignupIn` (`app/api/schemas.py`) and save them on the organization.

```json
{
  "unp": "123456789",
  "org_name": "ООО Ромашка",
  "address": "г. Минск, ул. Ленина, 5",
  "phone": "+375291234567",
  "last_name": "Петров",
  "first_name": "Иван",
  "email": "ivan@example.by",
  "password": "12345678"
}
```

| Field     | Type   | Rule                                                                           |
|-----------|--------|--------------------------------------------------------------------------------|
| `address` | string | required, not empty after `strip()`                                            |
| `phone`   | string | required, format `+375XXXXXXXXX` (the frontend already normalizes it to this)  |

- The frontend normalizes the phone before sending (`+375 29 123-45-67`, `80291234567`, `375291234567` → `+375291234567`),
  but the backend must still validate it: `^\+375\d{9}$`.
- Invalid phone → **422** (or 400) `{"detail": "Неверный номер телефона"}`.
- Empty address → **422** `{"detail": "Укажите адрес"}`.

### 2. Storage

Two new columns in the organizations table (`organizations`) + a migration:

- `address` — text, not null
- `phone` — varchar(13), not null

For existing organizations, the migration should use a default of `''` (or make the columns nullable) so old rows don't break.

### 3. `GET /api/registry/unp/{unp}` — already exists, no change needed

It already returns `{ "name": "...", "address": "..." }` (`CompanyOut`). The form uses it like this:

- when the user leaves the УНП field (9 digits) → request → fills **name** and, if `address` is not empty, **address**;
- for a legal entity the registry returns the address, so the field is filled in automatically;
- if `address` is empty (sole proprietor, individual, not in the registry) the field stays empty and the user types it by hand.

Please make sure that for a legal entity `address` is the real registered address string, and `""` (not `null`) when unknown.

### 4. `GET /api/org` (and anything else that returns `OrgOut`) — recommended

Add `address: string` and `phone: string` to `OrgOut`, so the frontend can later show and edit them in
the organization settings. The frontend does not use them yet, so adding them is safe.

## What the frontend does

- `address` and `phone` are sent together with the other fields in `POST /api/auth/signup`.
- The phone is validated and normalized in the browser before sending; on an invalid number the form shows
  "Введите номер в формате +375 29 123-45-67" and no request is made.
- The address can be edited by hand after it has been auto-filled.