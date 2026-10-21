import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { api, type Draft, type NodeSpec, type Params, type RunDetail, type Workflow } from "../../api";
import { Canvas, TRIGGER } from "../../components/workflow/Canvas";
import { NodePanel } from "../../components/workflow/NodePanel";
import { NodeSidePanel } from "../../components/workflow/NodeSidePanel";
import {
  allSteps,
  CONDITION,
  defaults,
  insertStep,
  nextPath,
  removeStep,
  setParams,
  stepAt,
  useNodeSpecs,
} from "../../components/workflow/steps";
import { RUN_STATUS } from "../../format";
import { PublishBadges } from "./Workflows";

const AUTOSAVE_MS = 700;

export function WorkflowEditor() {
  const { id } = useParams();
  const specs = useNodeSpecs();
  const workflow = useQuery({ queryKey: ["/workflows", id], queryFn: () => api<Workflow>(`/workflows/${id}`) });
  if (workflow.error) return <p className="err">{workflow.error.message}</p>;
  if (!workflow.data || !specs.data) return null;
  return <Editor key={id} workflow={workflow.data} specs={specs.data} />;
}

function Editor({ workflow, specs }: { workflow: Workflow; specs: Map<string, NodeSpec> }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { trigger_key, trigger_params, steps } = workflow.latest;
  const [draft, setDraft] = useState<Draft>({ name: workflow.name, trigger_key, trigger_params, steps });
  const [selected, setSelected] = useState<string | null>(TRIGGER);
  const [insertAt, setInsertAt] = useState(String(steps.length));

  // The draft autosaves a moment after the last change; publishing and test runs save it first.
  const latest = useRef(draft);
  const timer = useRef<number | undefined>(undefined);
  const path = `/workflows/${workflow.id}`;
  const update = (saved: Workflow) => {
    queryClient.setQueryData(["/workflows", String(saved.id)], saved);
    queryClient.invalidateQueries({ queryKey: ["/workflows"], exact: true });
  };
  const save = useMutation({ mutationFn: (body: Draft) => api<Workflow>(path, body, "PUT"), onSuccess: update });
  const flush = async () => {
    if (timer.current === undefined) return;
    clearTimeout(timer.current);
    timer.current = undefined;
    await save.mutateAsync(latest.current);
  };
  const change = (next: Draft) => {
    setDraft((latest.current = next));
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => flush().catch(() => undefined), AUTOSAVE_MS);
  };
  useEffect(
    () => () => {
      if (timer.current !== undefined) api(path, latest.current, "PUT").catch(() => undefined);
    },
    [path],
  );

  const publish = useMutation({
    mutationFn: async (action: "publish" | "unpublish") => (await flush(), api<Workflow>(`${path}/${action}`, {})),
    onSuccess: update,
  });
  const test = useMutation({ mutationFn: async () => (await flush(), api<RunDetail>(`${path}/test`, {})) });
  const remove = useMutation({
    mutationFn: () => (clearTimeout(timer.current), (timer.current = undefined), api(path, undefined, "DELETE")),
    onSuccess: () => (queryClient.invalidateQueries({ queryKey: ["/workflows"] }), navigate("/app/workflows")),
  });

  const pick = (spec: NodeSpec) => {
    const params = defaults(spec.params_schema);
    if (spec.kind === "trigger") {
      change({ ...draft, trigger_key: spec.key, trigger_params: params });
      setSelected(TRIGGER);
    } else {
      change({ ...draft, steps: insertStep(draft.steps, insertAt, { key: spec.key, params }) });
      setSelected(insertAt);
      setInsertAt(nextPath(insertAt));
    }
  };

  const trigger = specs.get(draft.trigger_key);
  const flat = allSteps(draft.steps);
  const variables = [...new Set([trigger, ...flat.map((step) => specs.get(step.key))].flatMap((spec) => spec?.outputs ?? []))];
  const step = selected === TRIGGER ? { key: draft.trigger_key, params: draft.trigger_params } : selected && stepAt(draft.steps, selected);
  const spec = step && specs.get(step.key);
  const setStepParams = (params: Params) =>
    change(selected === TRIGGER ? { ...draft, trigger_params: params } : { ...draft, steps: setParams(draft.steps, selected!, params) });
  const removeSelected = () => {
    const steps = removeStep(draft.steps, selected!);
    change({ ...draft, steps });
    setSelected(TRIGGER);
    setInsertAt(String(steps.length));
  };

  const published = workflow.published_version_id !== null;
  const changed = workflow.latest.id !== workflow.published_version_id || timer.current !== undefined;
  const error = save.error ?? publish.error ?? test.error ?? remove.error;

  return (
    <>
      <div className="wf-head">
        <input
          className="wf-name"
          aria-label="Название сценария"
          required
          value={draft.name}
          onChange={(e) => change({ ...draft, name: e.target.value })}
        />
        <PublishBadges workflow={workflow} />
        <small className="hint">{save.isPending ? "Сохраняем…" : "Изменения сохраняются сами"}</small>
        <div className="actions">
          <Link className="btn" to={`/app/executions?workflow_id=${workflow.id}`}>
            Запуски
          </Link>
          <button className="btn" disabled={test.isPending} onClick={() => test.mutate()}>
            {test.isPending ? "Запускаем…" : "Тестовый запуск"}
          </button>
          {published && (
            <button className="btn" disabled={publish.isPending} onClick={() => publish.mutate("unpublish")}>
              Снять с публикации
            </button>
          )}
          <button className="btn primary" disabled={!changed || publish.isPending} onClick={() => publish.mutate("publish")}>
            Опубликовать
          </button>
          <button
            className="btn"
            disabled={remove.isPending}
            onClick={() => confirm(`Удалить сценарий «${draft.name}»?`) && remove.mutate()}
          >
            Удалить
          </button>
        </div>
      </div>
      {error && <p className="err">{error.message}</p>}
      {test.data && (
        <p className="ok">
          Тестовый запуск на примере записи: {RUN_STATUS[test.data.status][0].toLowerCase()}. Сообщения клиенту
          пришли вам — в Telegram, если он подключён в «Настройках», и на почту.{" "}
          <Link to={`/app/executions/${test.data.id}`}>Подробнее</Link>
        </p>
      )}
      <div className="wf">
        <NodePanel
          specs={[...specs.values()]}
          hidden={new Set(flat.some((s) => s.key === CONDITION) ? [CONDITION] : [])}
          onPick={pick}
        />
        <div className="wf-canvas">
          <Canvas
            draft={draft}
            specs={specs}
            selected={selected}
            insertAt={insertAt}
            onSelect={setSelected}
            onInsertAt={setInsertAt}
          />
        </div>
        {spec ? (
          <NodeSidePanel
            key={selected}
            spec={spec}
            params={step.params}
            variables={variables}
            onChange={setStepParams}
            onRemove={selected === TRIGGER ? undefined : removeSelected}
          />
        ) : (
          <aside className="wf-panel wf-side">
            <p className="hint">Выберите шаг на схеме, чтобы настроить его.</p>
          </aside>
        )}
      </div>
    </>
  );
}
