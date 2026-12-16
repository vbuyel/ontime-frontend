/**
 * TEMPORARY, dev only: a fake backend for the owner cabinet, the client pages and the business page,
 * so they can be checked without a server. Remove before pushing: delete this file and the 2 lines marked `mock` in api.ts.
 * Data lives in memory and resets on reload. Set AS to "client" for a signed-in client, or "guest" for a visitor who is not signed in (the owner is the default).
 */
import { ApiError, type Client, type ClientAccount, type ClientCard, type ClientReview, type Me, type Org, type PublicBooking, type PublicOrg, type PublicReview, type Review } from "./api";

const ENABLED = import.meta.env.DEV;
if (ENABLED) console.info("[mock] fake backend is on"); // shows in the console so you can tell it is loaded
const AS = "owner" as "owner" | "client" | "guest";
/** Whether Google Calendar is connected: false shows the «Google необязателен» banner. */
const GOOGLE = false as boolean;

const hours = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();
const ago = (days: number) => hours(-days * 24);
const fail = (status: number, message: string): never => {
  throw new ApiError(status, message);
};

/* ---- owner ---- */
let org: Org = { name: "Салон «Красота»", slug: "salon-krasota", unp: "100373457", unp_verified: true, knowledge: "", description: "Современная студия красоты в центре Минска.", address: "г. Минск, пр. Независимости, 10", phone: "+375291112233" };
const owner: Me = { id: 1, email: "director.test@example.by", first_name: "Пётр", last_name: "Иванов", phone: null, role: "director", location_ids: [], organization: org };

let account: ClientAccount | null = { id: 42, email: "ivan@example.by", first_name: "Иван", last_name: "Петров", phone: "+375291234567", created_at: ago(30) };

const record = (id: number, days: number, status: "pending" | "confirmed" | "done") => ({
  id,
  starts_at: hours(days * 24),
  ends_at: hours(days * 24 + 1),
  service_id: 1,
  service: "Стрижка",
  staff_id: 2,
  staff: "Оксана",
  price: "45.00",
  status,
  confirmed_at: status === "pending" ? null : ago(1),
  confirm_by: status === "pending" ? hours(20) : null,
});
const person = (id: number, name: string, extra: Partial<ClientCard> = {}): ClientCard => ({
  id,
  name,
  phone: `+37529${String(1000000 + id * 111111).slice(0, 7)}`,
  email: id % 2 ? `${name.split(" ")[0].toLowerCase()}@example.by`.replace(/[^\x00-\x7F@.]/g, "a") : null,
  telegram_connected: id % 3 === 0,
  marketing_consent_at: id % 2 ? ago(40) : null,
  unsubscribed_at: null,
  blocked_at: null,
  block_reason: null,
  deleted_at: null,
  tags: id === 1 ? ["vip", "постоянный"] : [],
  visits_count: id * 2,
  revenue: String(id * 90),
  last_visit_at: ago(id * 12),
  created_at: ago(id * 20),
  notes: id === 1 ? "Предпочитает утренние слоты, любит капучино" : "",
  records: [record(100 + id, 2, "pending"), record(200 + id, -5, "done"), record(300 + id, -20, "done")],
  ...extra,
});
let clients: ClientCard[] = [
  person(1, "Анна Иванова"),
  person(2, "Борис Петров", { blocked_at: ago(3), block_reason: "Не пришёл на запись дважды" }),
  person(3, "Виктория Сидорова"),
  person(4, "Глеб Кузнецов"),
  person(5, "Дарья Морозова", { tags: ["vip"] }),
  person(6, "Егор Волков", { last_visit_at: null, visits_count: 0, revenue: "0", records: [] }),
];
const summary = ({ notes: _n, records: _r, ...rest }: ClientCard): Client => rest;
let linked = new Set([3]);
const cancelledRecords = new Set<number>();

let reviews: Review[] = [
  { id: 12, rating: 5, text: "Отличный мастер, всё аккуратно и вовремя!", status: "published", author_name: "Анна", created_at: ago(2), published_at: ago(2), reply: { review_id: 12, text: "Спасибо за тёплый отзыв!", created_at: ago(1) } },
  { id: 11, rating: 4, text: "Хороший салон, но немного пришлось подождать.", status: "published", author_name: "Борис", created_at: ago(4), published_at: ago(4), reply: null },
  { id: 10, rating: 3, text: "Нормально, но дороговато.", status: "pending", author_name: "Клиент", created_at: ago(5), published_at: null, reply: null },
  { id: 9, rating: 5, text: "Лучшая стрижка за последние годы.", status: "published", author_name: "Виктория", created_at: ago(9), published_at: ago(9), reply: null },
];

/* ---- public ---- */
const card = (page: number): PublicReview[] =>
  reviews.filter((r) => r.status === "published").slice((page - 1) * 2, page * 2).map(({ id, rating, text, author_name, created_at, published_at, reply }) => ({ id, rating, text, author_name, created_at, published_at, reply: reply && { text: reply.text, created_at: reply.created_at } }));
const photo = (n: number) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="${["#2a9d9f", "#e76f51", "#264653"][n % 3]}"/><text x="200" y="175" font-size="90" font-family="sans-serif" fill="#fff" text-anchor="middle">${n}</text></svg>`)}`;
const business = (): PublicOrg => ({
  name: org.name,
  slug: org.slug,
  description: org.description,
  address: org.address,
  phone: org.phone,
  city: { id: 1, name: "Минск", slug: "minsk" },
  categories: [
    { id: 1, name: "Красота", slug: "beauty", is_primary: true },
    { id: 2, name: "Медицина и здоровье", slug: "health", is_primary: false },
  ],
  photos: [1, 2, 3].map((n) => ({ id: n, url: photo(n), position: n - 1, width: 400, height: 300 })),
  services: [{ id: 1, title: "Стрижка", duration_min: 60, price: "45.00", is_active: true }],
  staff: [{ id: 2, name: "Оксана", service_ids: [1] }],
  rating: 4.7,
  reviews_count: 12,
  ai_voice: false,
  telegram_bot_url: "https://t.me/ontime_bot",
});

const bookingByToken = (token: string): PublicBooking => {
  const past = token === "past" || token === "reviewed";
  return {
    slug: org.slug,
    service: "Стрижка",
    service_id: 1,
    staff: "Оксана",
    staff_id: 2,
    starts_at: hours(past ? -50 : 48),
    ends_at: hours(past ? -49 : 49),
    telegram_link: token === "linked" ? null : "https://t.me/ontime_bot?start=c_demo",
    telegram_linked: token === "linked",
    confirm_by: token === "pending" ? hours(20) : null,
  };
};
const myReviews: Record<string, ClientReview> = {
  reviewed: { id: 77, rating: 4, text: "Всё хорошо, но пришлось немного подождать.", status: "pending", can_edit: true, created_at: ago(0), published_at: null },
};

/** Returns `{ data }` when the request is faked, `undefined` when the real backend should answer. */
export function mock(path: string, method: string, body: unknown): { data: unknown } | undefined {
  if (!ENABLED) return undefined;
  const url = new URL(path, "http://mock");
  const q = url.searchParams;
  const p = url.pathname;
  const input = (body ?? {}) as Record<string, any>;
  const ok = (data: unknown = undefined) => ({ data });
  let m: RegExpMatchArray | null;

  /* session */
  if (p === "/auth/me") return AS === "owner" ? ok(owner) : fail(401, "Требуется вход");
  if (p === "/auth/logout") return ok();
  if (p === "/auth/login") return ok(); // any email and password pass
  if (p === "/credentials") return AS === "owner" ? ok(GOOGLE ? [{ kind: "google", external_id: "demo@gmail.com", created_at: ago(10) }] : []) : fail(403, "Доступно только для владельца организации");
  if (p === "/org") {
    if (method === "PATCH") org = owner.organization = { ...org, ...input };
    return ok(org);
  }

  /* client account */
  if (p === "/auth/client/signup" && method === "POST") return ok((account = { id: 43, email: input.email, first_name: input.first_name, last_name: input.last_name, phone: input.phone, created_at: hours(0) }));
  if (p === "/auth/client/login") return ok();
  if (p === "/client/account") {
    if (AS === "owner") return fail(403, "Доступно только для аккаунта клиента");
    if (AS === "guest" || !account) return fail(401, "Требуется вход");
    if (method === "PATCH") account = { ...account, ...input };
    if (method === "DELETE") account = null;
    return ok(method === "DELETE" ? undefined : account);
  }

  /* clients */
  if (p === "/clients" && method === "GET") {
    const text = q.get("q")?.toLowerCase();
    const tag = q.get("tag")?.toLowerCase();
    const list = clients
      .filter((c) => !c.deleted_at)
      .filter((c) => !text || c.name.toLowerCase().includes(text) || (c.phone ?? "").startsWith(text))
      .filter((c) => !tag || c.tags.includes(tag))
      .filter((c) => !q.has("blocked") || (q.get("blocked") === "true") === Boolean(c.blocked_at))
      .filter((c) => !q.has("has_consent") || (q.get("has_consent") === "true") === Boolean(c.marketing_consent_at))
      .filter((c) => !q.has("inactive_days") || !c.last_visit_at || Date.now() - new Date(c.last_visit_at).getTime() > Number(q.get("inactive_days")) * 86_400_000);
    const from = Number(q.get("offset") ?? 0);
    return ok(list.slice(from, from + Number(q.get("limit") ?? 100)).map(summary));
  }
  if ((m = p.match(/^\/clients\/(\d+)$/))) {
    const id = Number(m[1]);
    const found = clients.find((c) => c.id === id) ?? fail(404, "Клиент не найден");
    if (method === "PATCH") Object.assign(found, input);
    if (method === "DELETE") Object.assign(found, { name: "Удалённый клиент", phone: null, email: null, notes: "", tags: [], deleted_at: hours(0) });
    return ok(method === "DELETE" ? undefined : { ...found, telegram_connected: linked.has(id) });
  }
  if ((m = p.match(/^\/clients\/(\d+)\/(block|unblock)$/))) {
    const found = clients.find((c) => c.id === Number(m![1]))!;
    Object.assign(found, m[2] === "block" ? { blocked_at: hours(0), block_reason: input.reason ?? null } : { blocked_at: null, block_reason: null });
    return ok(found);
  }
  if ((m = p.match(/^\/clients\/(\d+)\/tags(?:\/(.+))?$/))) {
    const found = clients.find((c) => c.id === Number(m![1]))!;
    if (method === "POST") found.tags = [...new Set([...found.tags, String(input.tag).trim().toLowerCase()])];
    else found.tags = found.tags.filter((t) => t !== decodeURIComponent(m![2]).toLowerCase());
    return ok({ tags: found.tags });
  }
  if ((m = p.match(/^\/clients\/(\d+)\/telegram$/))) {
    const id = Number(m[1]);
    if (method === "DELETE") linked.delete(id);
    return ok({ client_id: id, telegram_linked: linked.has(id), url: `https://t.me/ontime_bot?start=c_demo${id}` });
  }

  /* requests */
  if (p === "/records/pending") return ok(clients.filter((c) => c.id <= 2).map((c) => ({ id: c.id + 500, starts_at: hours(5), confirm_by: hours(20), service: "Стрижка", staff: "Оксана", client_id: c.id, client_name: c.name, client_phone: c.phone })));
  if ((m = p.match(/^\/records\/(\d+)\/(confirm|decline|cancel)$/))) {
    if (m[2] !== "confirm") cancelledRecords.add(Number(m[1])); // the record disappears from the calendar
    return ok();
  }
  if (p === "/records" && method === "GET") {
    const date = q.get("date")!;
    const count = (Number(date.slice(-2)) % 4) + 1;
    return ok(
      Array.from({ length: count }, (_, i) => ({
        id: Number(date.replaceAll("-", "")) * 10 + i,
        starts_at: `${date}T${String(7 + i * 2).padStart(2, "0")}:00:00Z`,
        ends_at: `${date}T${String(8 + i * 2).padStart(2, "0")}:00:00Z`,
        service: ["Стрижка", "Окрашивание", "Укладка"][i % 3],
        staff: ["Оксана", "Мария"][i % 2],
        client_name: clients[i % clients.length].name,
        client_phone: clients[i % clients.length].phone,
        status: i % 3 === 1 ? "pending" : "confirmed",
      })).filter((record) => !cancelledRecords.has(record.id)),
    );
  }

  /* owner reviews */
  if (p === "/reviews") return ok(reviews);
  if ((m = p.match(/^\/reviews\/(\d+)\/reply$/))) {
    const found = reviews.find((r) => r.id === Number(m![1]))!;
    found.reply = { review_id: found.id, text: String(input.text).trim(), created_at: hours(0) };
    return ok(found.reply);
  }

  /* the business page and the client's pages by token */
  if ((m = p.match(/^\/public\/bookings\/([^/]+)(?:\/(review))?$/))) {
    const token = m[1];
    if (!m[2]) return ok(bookingByToken(token));
    if (method === "GET") return myReviews[token] ? ok(myReviews[token]) : fail(404, "Отзыв не найден");
    const now = hours(0);
    myReviews[token] = { ...(myReviews[token] ?? { id: 78, status: "pending", can_edit: true, created_at: now, published_at: null }), ...input } as ClientReview;
    return ok(myReviews[token]);
  }
  if ((m = p.match(/^\/public\/([^/]+)\/reviews$/))) {
    const page = Number(q.get("page") ?? 1);
    const total = reviews.filter((r) => r.status === "published").length;
    return ok({ items: card(page), total, page, limit: 2, pages: Math.ceil(total / 2) });
  }
  if ((m = p.match(/^\/public\/([^/]+)\/staff$/))) return ok([{ id: 2, name: "Оксана" }]);
  if ((m = p.match(/^\/public\/([^/]+)\/slots$/))) return ok([10, 12, 15].map((h) => ({ staff_id: 2, starts_at: `${q.get("day")}T${String(h - 3).padStart(2, "0")}:00:00Z` })));
  if ((m = p.match(/^\/public\/([^/]+)$/))) return ok(business());

  return undefined;
}