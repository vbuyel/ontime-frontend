import { mock, mockUpload } from "./mock"; // mock
export type Org = {
  name: string;
  slug: string;
  unp: string;
  unp_verified: boolean;
  knowledge: string;
};

export type Service = { id: number; title: string; duration_min: number; price: string; is_active: boolean };
export type Staff = { id: number; name: string };
/** `has_calendar`: OnTime created the master's Google calendars. */
export type Master = Staff & { is_active: boolean; service_ids: number[]; has_calendar: boolean };

/** `working_min` and `load` are null while the master's working hours are unknown (no Google calendar). */
export type MasterLoad = {
  staff_id: number;
  name: string;
  records: number;
  booked_min: number;
  working_min: number | null;
  load: number | null;
};
export type AnalyticsPeriod = "day" | "week" | "month";
/** `ends_at` is exclusive; `load` is the staff load in %, null while unknown. */
export type Analytics = {
  starts_at: string;
  ends_at: string;
  records: number;
  revenue: string;
  new_clients: number;
  load: number | null;
  staff: MasterLoad[];
};

export type Role = "director" | "manager" | "master";
export type Me = { id: number; email: string; first_name: string; last_name: string; role: Role; location_ids: number[]; organization: Org };

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request(path: string, init: RequestInit): Promise<Response> {
  const response = await fetch(`/api${path}`, init).catch(() => {
    throw new ApiError(0, "Нет связи с сервером, проверьте интернет");
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new ApiError(response.status, error?.detail ?? "Что-то пошло не так, попробуйте ещё раз");
  }
  return response;
}

export async function api<T = void>(path: string, body?: unknown, method = body === undefined ? "GET" : "POST"): Promise<T> {
  const fake = mock(path, method, body); // mock
  if (fake) return fake.data as T; // mock
  const response = await request(path, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return response.status === 204 ? (undefined as T) : response.json();
}

/** One image as multipart; the browser sets the boundary itself, so no Content-Type here. */
export async function upload(file: File, kind: MediaKind): Promise<Media> {
  const fake = mockUpload(file, kind); // mock
  if (fake) return fake; // mock
  const body = new FormData();
  body.append("file", file);
  body.append("kind", kind);
  return (await request("/media/upload", { method: "POST", body })).json();
}

export function formJson(form: HTMLFormElement): Record<string, unknown> {
  const data: Record<string, unknown> = Object.fromEntries(new FormData(form));
  form.querySelectorAll<HTMLInputElement>("input[type=checkbox][name]").forEach((box) => (data[box.name] = box.checked));
  return data;
}

export type PublicOrg = Pick<Org, "name" | "slug"> & {
  services: Service[];
  ai_voice: boolean;
};
export type Slot = { staff_id: number; starts_at: string };
/** A record as its client sees it by the signed link. */
export type PublicBooking = {
  slug: string;
  service: string;
  service_id: number;
  staff: string;
  staff_id: number;
  starts_at: string;
  telegram_link: string | null;
  confirm_by: string | null; // set while the organization has not confirmed the record yet
};
export type PendingRecord = {
  id: number;
  starts_at: string;
  confirm_by: string;
  service: string;
  staff: string;
  client_name: string;
  client_phone: string;
};
/** A record of the organization's calendar; `pending` waits for the organization's answer (see «Заявки»). */
export type OrgRecord = {
  id: number;
  starts_at: string;
  ends_at: string;
  service: string;
  staff: string;
  client_name: string;
  client_phone: string;
  status: "pending" | "confirmed";
};
/** `email` is null when the client did not give one; `created_at` is when they were first added. */
export type Client = { id: number; name: string; phone: string; email: string | null; created_at: string };
export type CallbackRequest = { id: number; name: string | null; phone: string; note: string; created_at: string };
export type CredentialKind = "telegram_bot" | "google" | "smtp";
export type Credential = { kind: CredentialKind; external_id: string; created_at: string };

export type JsonSchema = {
  type?: string;
  title?: string;
  format?: string;
  enum?: string[];
  enumNames?: string[];
  default?: unknown;
  minimum?: number;
  maximum?: number;
  properties?: Record<string, JsonSchema>;
  required?: string[];
};
export type NodeKind = "trigger" | "action" | "logic";
export type NodeSpec = {
  key: string;
  title: string;
  kind: NodeKind;
  params_schema: JsonSchema;
  outputs: string[];
  credential: CredentialKind | null;
};
export type Params = Record<string, unknown>;
export type Step = { key: string; params: Params; then?: Step[] };
export type Draft = { name: string; trigger_key: string; trigger_params: Params; steps: Step[] };
export type Version = Omit<Draft, "name"> & { id: number };
export type Workflow = {
  id: number;
  name: string;
  template_key: string | null;
  published_version_id: number | null;
  latest: Version;
};
export type RunStatus = "waiting" | "running" | "success" | "failed" | "skipped";
export type Run = {
  id: number;
  workflow: Pick<Workflow, "id" | "name">;
  status: RunStatus;
  started_at: string;
  finished_at: string | null;
  resume_at: string | null;
};
export type RunStep = {
  step_path: string;
  attempt: number;
  status: "success" | "failed" | "skipped";
  output: Params | null;
  error: string | null;
  at: string;
};
export type RunDetail = Run & { version: Version; trigger_data: Params; steps: RunStep[] };

/* Cabinet of the director / manager: profile, posts, charts (API.md blocks 1–2) */
export type MediaKind = "avatar" | "post" | "highlight";
export type Media = { media_id: number; url: string; mime_type: string; width: number; height: number };
export type Location = { id: number; name: string; address: string };
export type ContactKey = "phone" | "email" | "telegram" | "whatsapp" | "instagram" | "website" | "work_address";
export type Contacts = Partial<Record<ContactKey, string | null>>;
export type UserProfile = {
  user_id: number;
  role: Role;
  username: string;
  full_name: string;
  avatar_url: string | null;
  bio: string;
  status_text: string;
  location_ids: number[];
  locations: Location[];
  counters: { locations_count: number; staff_count: number; records_month: number; posts_count: number; rating: number | null };
  contacts: Contacts;
  can_edit: boolean;
};
// API.md does not describe the bodies of posts and highlights yet: agree these two shapes with the backend
export type Post = { id: number; media_urls: string[]; caption: string; location_id: number | null; created_at: string };
export type PostPage = { items: Post[]; next_cursor: string | null };
export type Highlight = { id: number; title: string; cover_url: string; post_ids: number[] };

export type RecordOutcome = "completed" | "cancelled" | "no_show";
/** `GET /analytics/charts`: decimals come as strings, `bucket` is a day (YYYY-MM-DD) or an hour of the day. */
export type ChartsReport = {
  scope: { role: Role; location_ids: number[] };
  kpi: {
    revenue: string;
    revenue_delta_pct: number | null;
    records_total: number;
    records_completed: number;
    records_cancelled: number;
    records_no_show: number;
    average_check: string;
    load_pct: number | null;
  };
  revenue_series: { bucket: string; revenue: string; records: number }[];
  statuses_pie: { status: RecordOutcome; count: number; pct: number }[];
  top_services: { service_id: number; title: string; records: number; revenue: string }[];
  top_staff: { staff_id: number; name: string; records: number; revenue: string; load_pct: number | null }[];
};
/** `GET /analytics/locations`, director only. */
export type LocationsReport = {
  totals: { locations_count: number; revenue: string; records: number; average_load_pct: number | null };
  locations: {
    location_id: number;
    name: string;
    revenue: string;
    revenue_share_pct: number;
    revenue_delta_pct: number | null;
    records: number;
    load_pct: number | null;
    average_check: string;
    cancellation_rate: number;
    top_service: string | null;
    managers: { user_id: number; full_name: string }[];
  }[];
};