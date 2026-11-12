import { useQuery } from "@tanstack/react-query";
import { useRef } from "react";
import { api, type Client } from "../../api";
import { minskDate } from "../../format";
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
  const rows = clients.map((c) => [cell(c.name), phoneCell(c.phone), cell(c.email ?? ""), cell(dateOf(c.created_at))]);
  return "\uFEFF" + [COLUMNS.map(cell), ...rows].map((row) => row.join(";")).join("\r\n") + "\r\n";
}

/** «2026-10-01 12:30:00» in Minsk time. */
const minskTime = (iso: string) => new Date(iso).toLocaleString("sv-SE", { timeZone: "Europe/Minsk" });

/** Real date-times and widths that fit, so Excel shows it properly at once; the phone stays text and keeps its plus. */
const toXlsx = (clients: Client[]) =>
  xlsxBlob(
    COLUMNS,
    clients.map((c) => [c.name, c.phone, c.email, excelDate(minskTime(c.created_at))]),
    [{ width: 30 }, { width: 18 }, { width: 32 }, { width: 21, date: true }],
  );

function save(file: Blob, extension: string) {
  const url = URL.createObjectURL(file);
  Object.assign(document.createElement("a"), { href: url, download: `clients-${minskDate()}.${extension}` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Clients() {
  const clients = useQuery({ queryKey: ["/clients"], queryFn: () => api<Client[]>("/clients") });
  const list = clients.data;
  const menu = useRef<HTMLDivElement>(null);

  return (
    <>
      <h1>Клиенты</h1>
      {clients.error && <p className="err">{clients.error.message}</p>}
      {clients.isPending && <p className="hint">Загрузка…</p>}
      {list && (
        <>
          <div className="export">
            <span className="hint">Всего: {list.length}</span>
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
          {list.length === 0 && <p>Клиентов пока нет. Они появятся после первой записи.</p>}
          <div className="table-wrap">
            <table className="table">
              <tbody>
                {list.map((client) => (
                  <tr key={client.id}>
                    <td>{client.name}</td>
                    <td>
                      <a href={`tel:${client.phone}`}>{client.phone}</a>
                    </td>
                    <td className="hint">{client.email}</td>
                    <td className="hint">{dateOf(client.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}