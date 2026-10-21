import type { RunStatus, Service } from "./api";

/** «45 BYN», «1,5 BYN». */
export const money = (value: string | number) => `${Number(value).toLocaleString("ru-RU")} BYN`;

/** «60 мин · 45 BYN». */
export const price = ({ duration_min, price }: Service) => `${duration_min} мин · ${money(price)}`;

export const day = (date: string) =>
  new Date(`${date}T00:00`).toLocaleDateString("ru-RU", { weekday: "short", day: "numeric", month: "short" });

const inMinsk = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Date(iso).toLocaleString("ru-RU", { timeZone: "Europe/Minsk", ...options });

/** «14:00» and «пн, 12 окт.» in Minsk time, whatever the browser's time zone. */
export const timeOf = (iso: string) => inMinsk(iso, { hour: "2-digit", minute: "2-digit" });
export const dayOf = (iso: string) => inMinsk(iso, { weekday: "short", day: "numeric", month: "short" });

/** YYYY-MM-DD of today in Minsk plus `offset` days. */
export const minskDate = (offset = 0) =>
  new Date(Date.now() + offset * 86_400_000).toLocaleDateString("sv-SE", { timeZone: "Europe/Minsk" });

/** The 9 digits after +375, also when a full number is pasted. */
export const phoneDigits = (input: string) => input.replace(/\D/g, "").replace(/^375(?=\d{9})/, "").slice(0, 9);

export const RUN_STATUS: Record<RunStatus, [label: string, badge: string]> = {
  success: ["Успешно", "ok"],
  failed: ["Ошибка", ""],
  waiting: ["Ожидает", "off"],
  running: ["Выполняется", "off"],
  skipped: ["Пропущен", "off"],
};

/** «пн, 12 окт. 14:00» in Minsk time. */
export const moment = (iso: string) => `${dayOf(iso)} ${timeOf(iso)}`;
