import { useState } from "react";
import type { NodeKind, NodeSpec } from "../../api";
import { Icon } from "./Canvas";

const GROUPS: [NodeKind, string][] = [
  ["trigger", "Триггеры"],
  ["action", "Действия"],
  ["logic", "Логика"],
];

/** Nodes to add. A trigger replaces the workflow's trigger; other nodes go to the chosen «+». */
export function NodePanel({ specs, hidden, onPick }: { specs: NodeSpec[]; hidden: Set<string>; onPick: (spec: NodeSpec) => void }) {
  const [query, setQuery] = useState("");
  const shown = specs.filter((spec) => !hidden.has(spec.key) && spec.title.toLowerCase().includes(query.toLowerCase()));
  return (
    <aside className="wf-panel">
      <input type="search" placeholder="Поиск шага" value={query} onChange={(e) => setQuery(e.target.value)} />
      {GROUPS.map(([kind, title]) => {
        const group = shown.filter((spec) => spec.kind === kind);
        return (
          group.length > 0 && (
            <section key={kind}>
              <h4>{title}</h4>
              {group.map((spec) => (
                <button key={spec.key} className={`wf-pick ${kind}`} onClick={() => onPick(spec)}>
                  <span className="wf-icon">
                    <Icon kind={kind} />
                  </span>
                  {spec.title}
                </button>
              ))}
            </section>
          )
        );
      })}
    </aside>
  );
}
