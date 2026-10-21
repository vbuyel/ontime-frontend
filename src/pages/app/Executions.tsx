import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams, useSearchParams } from "react-router";
import { api, type Params, type Run, type RunDetail, type RunStatus, type Workflow } from "../../api";
import { stepAt, useNodeSpecs } from "../../components/workflow/steps";
import { moment, RUN_STATUS } from "../../format";

const Status = ({ status }: { status: RunStatus }) => <span className={`badge ${RUN_STATUS[status][1]}`}>{RUN_STATUS[status][0]}</span>;

const Json = ({ data }: { data: Params }) => <pre className="json">{JSON.stringify(data, null, 2)}</pre>;

export function Executions() {
  const [filters, setFilters] = useSearchParams();
  const workflows = useQuery({ queryKey: ["/workflows"], queryFn: () => api<Workflow[]>("/workflows") });
  const runs = useQuery({
    queryKey: ["/executions", filters.toString()],
    queryFn: () => api<Run[]>(`/executions?${filters}`),
    refetchInterval: 30_000,
  });
  const filter = (name: string, value: string) => {
    if (value) filters.set(name, value);
    else filters.delete(name);
    setFilters(filters);
  };

  return (
    <>
      <h1>Запуски</h1>
      <p className="hint">История сценариев за 30 дней.</p>
      <div className="pair">
        <label>
          Сценарий
          <select value={filters.get("workflow_id") ?? ""} onChange={(e) => filter("workflow_id", e.target.value)}>
            <option value="">Все</option>
            {workflows.data?.map((workflow) => (
              <option key={workflow.id} value={workflow.id}>
                {workflow.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Статус
          <select value={filters.get("status") ?? ""} onChange={(e) => filter("status", e.target.value)}>
            <option value="">Все</option>
            {Object.entries(RUN_STATUS).map(([status, [label]]) => (
              <option key={status} value={status}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {runs.isSuccess && runs.data.length === 0 && <p>Запусков пока нет.</p>}
      <div className="table-wrap">
        <table className="table">
          <tbody>
            {runs.data?.map((run) => (
              <tr key={run.id}>
                <td>
                  <Link to={String(run.id)}>{run.workflow.name}</Link>
                </td>
                <td>
                  <Status status={run.status} />
                </td>
                <td>{moment(run.started_at)}</td>
                <td className="hint">{run.resume_at && `продолжится ${moment(run.resume_at)}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function Execution() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const specs = useNodeSpecs();
  const key = ["/executions", id];
  const run = useQuery({ queryKey: key, queryFn: () => api<RunDetail>(`/executions/${id}`) });
  const retry = useMutation({
    mutationFn: () => api<RunDetail>(`/executions/${id}/retry`, {}),
    onSuccess: (detail) => queryClient.setQueryData(key, detail),
  });
  if (run.error) return <p className="err">{run.error.message}</p>;
  if (!run.data) return null;
  const { workflow, status, started_at, finished_at, resume_at, version, trigger_data, steps } = run.data;

  return (
    <>
      <p>
        <Link to="/app/executions">← Все запуски</Link>
      </p>
      <div className="card-head">
        <h1>
          <Link to={`/app/workflows/${workflow.id}`}>{workflow.name}</Link>
        </h1>
        <Status status={status} />
      </div>
      <p className="sum">
        <span>Начат: {moment(started_at)}</span>
        {finished_at && <span>Завершён: {moment(finished_at)}</span>}
        {resume_at && <span>Продолжится: {moment(resume_at)}</span>}
      </p>
      {status === "failed" && (
        <div className="actions">
          <button className="btn primary" disabled={retry.isPending} onClick={() => retry.mutate()}>
            Повторить
          </button>
        </div>
      )}
      {retry.error && <p className="err">{retry.error.message}</p>}
      <h3>Шаги</h3>
      {steps.length === 0 && <p>Ни один шаг ещё не выполнялся.</p>}
      <ul className="bookings">
        {steps.map((step) => (
          <li key={`${step.step_path}:${step.attempt}`} className="bk">
            <b>{step.step_path.split(".then.").map((n) => Number(n) + 1).join(".")}</b>
            <span>
              {specs.data?.get(stepAt(version.steps, step.step_path)?.key ?? "")?.title ?? "Шаг"}
              <small>
                {moment(step.at)}
                {step.attempt > 1 && ` · попытка ${step.attempt}`}
              </small>
              {step.error && <small className="err">{step.error}</small>}
              {step.output && Object.keys(step.output).length > 0 && <Json data={step.output} />}
            </span>
            <Status status={step.status} />
          </li>
        ))}
      </ul>
      <details>
        <summary>Данные запуска</summary>
        <Json data={trigger_data} />
      </details>
    </>
  );
}
