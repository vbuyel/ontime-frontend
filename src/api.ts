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

export type Me = { email: string; first_name: string; last_name: string; organization: Org };

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function api<T = void>(path: string, body?: unknown, method = body === undefined ? "GET" : "POST"): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => {
    throw new ApiError(0, "Нет связи с сервером, проверьте интернет");
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new ApiError(response.status, error?.detail ?? "Что-то пошло не так, попробуйте ещё раз");
  }
  return response.status === 204 ? (undefined as T) : response.json();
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