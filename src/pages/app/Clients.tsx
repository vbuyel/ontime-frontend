import { useInfiniteQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { api, type Client } from "../../api";
import { Chips } from "../../components/Chips";
import { minskDate, money } from "../../format";
import { excelDate, xlsxBlob } from "../../xlsx";

const COLUMNS = ["Имя", "Телефон", "Email", "Добавлен"];

/** «01.10.2026 12:30» in Minsk time. */
const dateOf = (iso: string) =>
  new Date(iso)
    .toLocaleString("ru-RU", { timeZone: "Europe/Minsk", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" })
    .replace(",", "");

/** A quoted CSV cell; a leading = + - @ is defused so a spreadsheet never runs it as a formula. */
const cell = (value: string) => `"${(/^[=+\-@\t\r]/.test(value) ? `'${value}` : value).replaceAll('"', '""')}"`;

/** Excel reads «+375…» as a number and drops the plus: a text formula keeps the number as it is. */
const phoneCell = (phone: string) => (/^\+\d+$/.test(phone) ? `="${phone}"` : cell(phone));

/** `;` separates cells (Excel with a Russian locale), the BOM makes it read the file as UTF-8. */
function toCsv(clients: Client[]) {
  const rows = clients.map((c) => [cell(c.name), phoneCell(c.phone ?? ""), cell(c.email ?? ""), cell(dateOf(c.created_at))]);
  return "\uFEFF" + [COLUMNS.map(cell), ...rows].map((row) => row.join(";")).join("\r\n") + "\r\n";
}

/** «2026-10-01 12:30:00» in Minsk time. */
const minskTime = (iso: string) => new Date(iso).toLocaleString("sv-SE", { timeZone: "Europe/Minsk" });

/** Real date-times and widths that fit, so Excel shows it properly at once; the phone stays text and keeps its plus. */
const toXlsx = (clients: Client[]) =>
  xlsxBlob(
    COLUMNS,
    clients.map((c) => [c.name, c.phone ?? "", c.email, excelDate(minskTime(c.created_at))]),
    [{ width: 30 }, { width: 18 }, { width: 32 }, { width: 21, date: true }],
  );

function save(file: Blob, extension: string) {
  const url = URL.createObjectURL(file);
  Object.assign(document.createElement("a"), { href: url, download: `clients-${minskDate()}.${extension}` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const PAGE = 100;
type Status = "all" | "active" | "blocked";
type Consent = "all" | "yes" | "no";
const STATUSES: [Status, string][] = [
  ["all", "Все"],
  ["active", "Активные"],
  ["blocked", "Заблокированные"],
];
const CONSENTS: [Consent, string][] = [
  ["all", "Любое согласие"],
  ["yes", "Есть согласие на рассылки"],
  ["no", "Нет согласия"],
];
const INACTIVE = [
  ["", "Любая активность"],
  ["30", "Не были 30 дней"],
  ["60", "Не были 60 дней"],
  ["90", "Не были 90 дней"],
  ["180", "Не были полгода"],
];

/** The value of a text filter, applied 300 ms after the typing stops so every key does not hit the server. */
function useDebounced(value: string) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), 300);
    return () => clearTimeout(timer);
  }, [value]);
  return debounced;
}

export function Clients() {
  const [q, setQ] = useState("");
  const [tag, setTag] = useState("");
  const [status, setStatus] = useState<Status>("all");
  const [consent, setConsent] = useState<Consent>("all");
  const [inactive, setInactive] = useState("");
  const search = useDebounced(q.trim());
  const tagged = useDebounced(tag.trim());
  const clients = useInfiniteQuery({
    queryKey: ["/clients", { search, tagged, status, consent, inactive }],
    queryFn: ({ pageParam }) => {
      const query = new URLSearchParams({ limit: String(PAGE), offset: String(pageParam) });
      if (search) query.set("q", search);
      if (tagged) query.set("tag", tagged);
      if (status !== "all") query.set("blocked", String(status === "blocked"));
      if (consent !== "all") query.set("has_consent", String(consent === "yes"));
      if (inactive) query.set("inactive_days", inactive);
      return api<Client[]>(`/clients?${query}`);
    },
    initialPageParam: 0,
    getNextPageParam: (last, pages) => (last.length === PAGE ? pages.length * PAGE : undefined),
  });
  const list = clients.data?.pages.flat();
  const menu = useRef<HTMLDivElement>(null);
  const filtered = Boolean(search || tagged || status !== "all" || consent !== "all" || inactive);

  return (
    <>
      <h1>Клиенты</h1>
      <div className="client-filters">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Имя или телефон (+37529…)" aria-label="Поиск по имени или телефону" maxLength={100} />
        <input value={tag} onChange={(e) => setTag(e.target.value)} placeholder="Тег" aria-label="Тег" maxLength={20} />
        <select value={inactive} onChange={(e) => setInactive(e.target.value)} aria-label="Активность">
          {INACTIVE.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <div className="client-chips">
        <Chips label="Статус" options={STATUSES} value={status} onChange={setStatus} />
        <Chips label="Согласие" options={CONSENTS} value={consent} onChange={setConsent} />
      </div>
      {clients.error && <p className="err">{clients.error.message}</p>}
      {clients.isPending && <p className="hint">Загрузка…</p>}
      {list && (
        <>
          <div className="export">
            <span className="hint">Показано: {list.length}{clients.hasNextPage ? "+" : ""}</span>
            <div className="actions">
              <button
                className="btn drop"
                popovertarget="export-menu"
                disabled={list.length === 0}
                onClick={(e) => {
                  // the popover sits in the top layer, so it is placed under the button by hand
                  const r = e.currentTarget.getBoundingClientRect();
                  Object.assign(menu.current!.style, { top: `${r.bottom + 8}px`, right: `${innerWidth - r.right}px` });
                }}
              >
                Экспорт
              </button>
              <div className="menu export-menu" id="export-menu" popover="auto" ref={menu}>
                <button onClick={() => (save(new Blob([toCsv(list)], { type: "text/csv;charset=utf-8" }), "csv"), menu.current?.hidePopover())}>
                  CSV
                </button>
                <button onClick={() => (save(toXlsx(list), "xlsx"), menu.current?.hidePopover())}>Excel (.xlsx)</button>
              </div>
            </div>
          </div>
          {list.length === 0 && <p>{filtered ? "Никого не нашли. Измените фильтры." : "Клиентов пока нет. Они появятся после первой записи."}</p>}
          {list.length > 0 && (
            <div className="table-wrap">
              <table className="table clients-table">
                <thead>
                  <tr>
                    <th>Имя</th>
                    <th>Телефон</th>
                    <th>Визиты</th>
                    <th>Выручка</th>
                    <th>Последний визит</th>
                    <th>Теги</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((client) => (
                    <tr key={client.id}>
                      <td>
                        <Link to={`/app/clients/${client.id}`}>{client.name}</Link>
                        {client.blocked_at && <span className="badge">Заблокирован</span>}
                        {client.telegram_connected && <span className="badge ok">Telegram</span>}
                        {client.email && <small className="hint">{client.email}</small>}
                      </td>
                      <td>{client.phone && <a href={`tel:${client.phone}`}>{client.phone}</a>}</td>
                      <td>{client.visits_count}</td>
                      <td>{money(client.revenue)}</td>
                      <td className="hint">{client.last_visit_at ? dateOf(client.last_visit_at).slice(0, 10) : "—"}</td>
                      <td className="hint">{client.tags.join(", ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {clients.hasNextPage && (
            <div className="actions">
              <button className="btn" disabled={clients.isFetchingNextPage} onClick={() => clients.fetchNextPage()}>
                Показать ещё
              </button>
            </div>
          )}
        </>
      )}
    </>
  );
}