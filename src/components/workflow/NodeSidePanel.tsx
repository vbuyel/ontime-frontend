import { useQuery } from "@tanstack/react-query";
import { useRef, type FocusEvent } from "react";
import { useNavigate } from "react-router";
import { api, type Credential, type JsonSchema, type NodeSpec, type Params } from "../../api";
import { FieldPicker, label, toKeys, toLabels } from "./FieldPicker";

type Props = {
  spec: NodeSpec;
  params: Params;
  variables: string[];
  onChange: (params: Params) => void;
  onRemove?: () => void;
};

/** «Параметры» form generated from the node's JSON schema, its sender credential and the «Данные» picker. */
export function NodeSidePanel({ spec, params, variables, onChange, onRemove }: Props) {
  const fields = Object.entries(spec.params_schema.properties ?? {});
  const templates = fields.filter(([, field]) => field.format === "template").map(([name]) => name);
  const focused = useRef<HTMLTextAreaElement | null>(null);
  const set = (name: string, value: unknown) => {
    const next = { ...params, [name]: value };
    if (value === undefined) delete next[name];
    onChange(next);
  };

  const insert = (token: string) => {
    const element = focused.current;
    const name = element?.name ?? templates[0];
    const text = toLabels(String(params[name] ?? ""));
    const [start, end] = element ? [element.selectionStart, element.selectionEnd] : [text.length, text.length];
    set(name, toKeys(text.slice(0, start) + token + text.slice(end)));
    setTimeout(() => element?.setSelectionRange(start + token.length, start + token.length));
  };

  return (
    <aside className="wf-panel wf-side">
      <h3>{spec.title}</h3>
      {spec.credential && <Sender kind={spec.credential} />}
      {fields.length > 0 && <h4>Параметры</h4>}
      {fields.map(([name, field]) => (
        <label key={name}>
          {field.title}
          <Input
            name={name}
            field={field}
            value={params[name]}
            variables={variables}
            onChange={(value) => set(name, value)}
            onFocus={(e) => (focused.current = e.currentTarget instanceof HTMLTextAreaElement ? e.currentTarget : null)}
          />
        </label>
      ))}
      {templates.length > 0 && <FieldPicker variables={variables} onPick={insert} />}
      {onRemove && (
        <button className="btn" onClick={onRemove}>
          Удалить шаг
        </button>
      )}
    </aside>
  );
}

type InputProps = {
  name: string;
  field: JsonSchema;
  value: unknown;
  variables: string[];
  onChange: (value: unknown) => void;
  onFocus: (e: FocusEvent<HTMLElement>) => void;
};

function Input({ name, field, value, variables, onChange, onFocus }: InputProps) {
  const options = field.enum
    ? field.enum.map((option, n) => [option, field.enumNames?.[n] ?? option])
    : field.format === "variable" && variables.map((variable) => [variable, label(variable)]);
  if (options)
    return (
      <select name={name} value={String(value ?? "")} onChange={(e) => onChange(e.target.value || undefined)} onFocus={onFocus}>
        <option value="">—</option>
        {options.map(([option, label]) => (
          <option key={option} value={option}>
            {label}
          </option>
        ))}
      </select>
    );
  if (field.type === "integer")
    return (
      <input
        name={name}
        type="number"
        min={field.minimum}
        max={field.maximum}
        value={value === undefined ? "" : String(value)}
        onChange={(e) => onChange(e.target.value === "" ? undefined : Number(e.target.value))}
        onFocus={onFocus}
      />
    );
  if (field.format === "template")
    return <textarea name={name} value={toLabels(String(value ?? ""))} onChange={(e) => onChange(toKeys(e.target.value))} onFocus={onFocus} />;
  return <input name={name} value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} onFocus={onFocus} />;
}

/** The node sends with the organization's own credential of this kind if connected, else with OnTime's shared one. */
function Sender({ kind }: { kind: NonNullable<NodeSpec["credential"]> }) {
  const navigate = useNavigate();
  const credentials = useQuery({ queryKey: ["/credentials"], queryFn: () => api<Credential[]>("/credentials") });
  const own = credentials.data?.find((credential) => credential.kind === kind);
  return (
    <label>
      Отправитель
      <select value="current" onChange={() => navigate("/app/credentials")}>
        <option value="current">{own ? `Ваш: ${own.external_id}` : "Общий OnTime"}</option>
        <option value="new">{own ? "Изменить…" : "Создать новое…"}</option>
      </select>
    </label>
  );
}
