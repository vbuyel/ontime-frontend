import { useQuery } from "@tanstack/react-query";
import { api, type JsonSchema, type NodeSpec, type Params, type Step } from "../../api";

/** The node registry from the backend, by key. */
export function useNodeSpecs() {
  return useQuery({
    queryKey: ["/nodes"],
    queryFn: () => api<NodeSpec[]>("/nodes"),
    staleTime: Infinity,
    select: (specs) => new Map(specs.map((spec) => [spec.key, spec])),
  });
}

/** The step format's branching step (`{"key": "if", "then": [...]}`); a workflow has at most one. */
export const CONDITION = "if";

/**
 * Steps are addressed like the backend's run log: "2" is the third step, "1.then.0" the first step of the
 * «Условие» branch at "1". An insertion point is the path the new step will get.
 */
const indices = (path: string) => path.split(".then.").map(Number);

function edit(steps: Step[], [index, ...rest]: number[], change: (list: Step[], index: number) => void): Step[] {
  const list = [...steps];
  if (rest.length) list[index] = { ...list[index], then: edit(list[index].then ?? [], rest, change) };
  else change(list, index);
  return list;
}

export const stepAt = (steps: Step[], path: string): Step | undefined =>
  indices(path).reduce<Step | undefined>((step, index, n) => (n ? step?.then : steps)?.[index], undefined);

export const insertStep = (steps: Step[], path: string, step: Step) =>
  edit(steps, indices(path), (list, index) => list.splice(index, 0, step));

export const removeStep = (steps: Step[], path: string) =>
  edit(steps, indices(path), (list, index) => list.splice(index, 1));

export const setParams = (steps: Step[], path: string, params: Params) =>
  edit(steps, indices(path), (list, index) => (list[index] = { ...list[index], params }));

export const allSteps = (steps: Step[]): Step[] => steps.flatMap((step) => [step, ...allSteps(step.then ?? [])]);

export const defaults = (schema: JsonSchema): Params =>
  Object.fromEntries(
    Object.entries(schema.properties ?? {}).flatMap(([name, field]) => (field.default === undefined ? [] : [[name, field.default]])),
  );

export const incomplete = (schema: JsonSchema, params: Params) =>
  (schema.required ?? []).some((name) => params[name] === undefined || params[name] === "");

/** The path after `path` in the same list: where the next step goes after inserting at `path`. */
export const nextPath = (path: string) => path.replace(/\d+$/, (index) => String(Number(index) + 1));
