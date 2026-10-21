import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router";
import { api, type Workflow } from "../../api";
import { useNodeSpecs } from "../../components/workflow/steps";

export function PublishBadges({ workflow }: { workflow: Workflow }) {
  const published = workflow.published_version_id !== null;
  return (
    <>
      <span className={published ? "badge ok" : "badge off"}>{published ? "Опубликован" : "Черновик"}</span>
      {published && workflow.latest.id !== workflow.published_version_id && (
        <span className="badge">Есть неопубликованные изменения</span>
      )}
    </>
  );
}

export function Workflows() {
  const navigate = useNavigate();
  const specs = useNodeSpecs();
  const create = useMutation({
    mutationFn: () =>
      api<Workflow>("/workflows", {
        name: "Новый сценарий",
        trigger_key: [...specs.data!.values()].find((spec) => spec.kind === "trigger")!.key,
      }),
    onSuccess: (workflow) => navigate(String(workflow.id)),
  });

  return (
    <>
      <div className="card-head">
        <h1>Сценарии</h1>
        <button className="btn primary" disabled={!specs.data || create.isPending} onClick={() => create.mutate()}>
          Новый сценарий
        </button>
      </div>
      <p className="hint">Что и когда отправлять клиентам и вам. Работают только опубликованные сценарии.</p>
      {create.error && <p className="err">{create.error.message}</p>}
      <WorkflowList />
    </>
  );
}

export function WorkflowList() {
  const specs = useNodeSpecs();
  const workflows = useQuery({ queryKey: ["/workflows"], queryFn: () => api<Workflow[]>("/workflows") });
  return (
    <ul className="bookings">
      {workflows.data?.map((workflow) => (
        <li key={workflow.id}>
          <Link className="bk row" to={`/app/workflows/${workflow.id}`}>
            <span>
              {workflow.name}
              <small>{specs.data?.get(workflow.latest.trigger_key)?.title}</small>
            </span>
            <span className="actions">
              <PublishBadges workflow={workflow} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
