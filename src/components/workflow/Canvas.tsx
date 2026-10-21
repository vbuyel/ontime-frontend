import {
  BaseEdge,
  Controls,
  EdgeLabelRenderer,
  getSmoothStepPath,
  Handle,
  Position,
  ReactFlow,
  type Edge,
  type EdgeProps,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import type { Draft, NodeKind, NodeSpec, Step } from "../../api";
import { CONDITION, incomplete } from "./steps";

export const TRIGGER = "trigger";
const WIDTH = 260;
const GAP = 130;
const BRANCH = WIDTH + 100;
const PLUS = 36;

const KIND: Record<NodeKind, string> = { trigger: "Триггер", action: "Действие", logic: "Логика" };

export const ICONS: Record<NodeKind, string> = {
  trigger: "M13 2 4 14h7l-1 8 9-12h-7z",
  action: "M3 11 21 3l-8 18-2-8z",
  logic: "M6 3v12M18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 9a9 9 0 0 1-9 9",
};

export const Icon = ({ kind }: { kind: NodeKind }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={ICONS[kind]} />
  </svg>
);

type StepData = { spec?: NodeSpec; warn: boolean; selected: boolean; branch: boolean };
type AddData = { target: boolean };
type InsertData = { label?: string; path?: string; target: boolean; onInsert: (path: string) => void };

function StepNode({ data: { spec, warn, selected, branch } }: NodeProps<Node<StepData>>) {
  return (
    <div className={`wf-node ${spec?.kind ?? ""}${selected ? " sel" : ""}`}>
      {spec?.kind !== "trigger" && <Handle type="target" position={Position.Top} isConnectable={false} />}
      <span className="wf-icon">{spec && <Icon kind={spec.kind} />}</span>
      <span>
        <small>{warn ? "Заполните параметры" : spec ? KIND[spec.kind] : "Неизвестный шаг"}</small>
        <b>{spec?.title}</b>
      </span>
      <Handle type="source" position={Position.Bottom} isConnectable={false} />
      {branch && <Handle id="then" type="source" position={Position.Right} isConnectable={false} />}
    </div>
  );
}

function AddNode({ data }: NodeProps<Node<AddData>>) {
  return (
    <div className={`wf-plus${data.target ? " sel" : ""}`} title="Добавить шаг сюда">
      <Handle type="target" position={Position.Top} isConnectable={false} />+
    </div>
  );
}

function InsertEdge({ data, ...edge }: EdgeProps<Edge<InsertData>>) {
  const [path, x, y] = getSmoothStepPath(edge);
  return (
    <>
      <BaseEdge path={path} style={edge.style} />
      <EdgeLabelRenderer>
        <div className="wf-edge" style={{ transform: `translate(-50%, -50%) translate(${x}px, ${y}px)` }}>
          {data?.label && <span>{data.label}</span>}
          {data?.path !== undefined && (
            <button
              className={data.target ? "sel" : ""}
              title="Вставить шаг сюда"
              onClick={() => data.onInsert(data.path!)}
            >
              +
            </button>
          )}
        </div>
      </EdgeLabelRenderer>
    </>
  );
}

const nodeTypes = { step: StepNode, add: AddNode };
const edgeTypes = { insert: InsertEdge };

type Props = {
  draft: Draft;
  specs: Map<string, NodeSpec>;
  selected: string | null;
  insertAt: string;
  onSelect: (path: string) => void;
  onInsertAt: (path: string) => void;
};

/** Trigger on top, steps below, the «Условие» branch to the right. Positions are computed from the steps. */
export function Canvas({ draft, specs, selected, insertAt, onSelect, onInsertAt }: Props) {
  const nodes: Node[] = [];
  const edges: Edge<InsertData>[] = [];
  const stepNode = (id: string, step: Pick<Step, "key" | "params">, x: number, y: number) => {
    const spec = specs.get(step.key);
    const data: StepData = {
      spec,
      warn: !!spec && incomplete(spec.params_schema, step.params),
      selected: selected === id,
      branch: step.key === CONDITION,
    };
    nodes.push({ id, type: "step", position: { x, y }, data });
  };
  const link = (source: string, target: string, data: Omit<InsertData, "onInsert" | "target">, branch = false) =>
    edges.push({
      id: `${source}>${target}`,
      source,
      target,
      sourceHandle: branch ? "then" : undefined,
      type: "insert",
      data: { ...data, target: data.path === insertAt, onInsert: onInsertAt },
    });

  const chain = (steps: Step[], prefix: string, x: number, y: number, from: string, label?: string) => {
    let previous = from;
    let branch = !!label;
    steps.forEach((step, n) => {
      const path = `${prefix}${n}`;
      y += GAP;
      stepNode(path, step, x, y);
      link(previous, path, { path, label }, branch);
      if (step.key === CONDITION) chain(step.then ?? [], `${path}.then.`, x + BRANCH, y, path, "Да");
      [previous, label, branch] = [path, step.key === CONDITION ? "Нет" : undefined, false];
    });
    const end = `${prefix}${steps.length}`;
    nodes.push({ id: `+${end}`, type: "add", position: { x: x + (WIDTH - PLUS) / 2, y: y + GAP }, data: { target: end === insertAt } });
    link(previous, `+${end}`, { label }, branch);
  };

  stepNode(TRIGGER, { key: draft.trigger_key, params: draft.trigger_params }, 0, 0);
  chain(draft.steps, "", 0, 0, TRIGGER);

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      edgeTypes={edgeTypes}
      onNodeClick={(_, node) => (node.type === "add" ? onInsertAt(node.id.slice(1)) : onSelect(node.id))}
      nodesDraggable={false}
      nodesConnectable={false}
      deleteKeyCode={null}
      fitView
      fitViewOptions={{ maxZoom: 1 }}
      minZoom={0.3}
      ariaLabelConfig={ARIA}
    >
      <Controls showInteractive={false} />
    </ReactFlow>
  );
}

const ARIA = {
  "node.a11yDescription.default": "Нажмите Enter, чтобы выбрать шаг.",
  "node.a11yDescription.keyboardDisabled": "Нажмите Enter, чтобы выбрать шаг.",
  "edge.a11yDescription.default": "Связь между шагами.",
  "controls.ariaLabel": "Масштаб",
  "controls.zoomIn.ariaLabel": "Приблизить",
  "controls.zoomOut.ariaLabel": "Отдалить",
  "controls.fitView.ariaLabel": "Показать весь сценарий",
};
