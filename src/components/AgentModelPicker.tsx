import type { Agent, Effort } from "../types";
import {
  AGENTS,
  AGENT_LABELS,
  EFFORTS,
  MODELS_BY_AGENT,
  defaultModelFor,
} from "../lib/models";

interface Props {
  agent: Agent;
  model: string;
  effort: Effort;
  onChange: (next: { agent: Agent; model: string; effort: Effort }) => void;
}

// Shared agent / model / effort selector. Model options are filtered to the
// chosen agent (a mismatch is a 400 from the API); switching agent resets the
// model to that agent's default.
export function AgentModelPicker({ agent, model, effort, onChange }: Props) {
  const models = MODELS_BY_AGENT[agent] ?? [];
  const modelKnown = models.includes(model);

  return (
    <div className="picker-grid">
      <div className="field">
        <label>Agent</label>
        <select
          value={agent}
          onChange={(e) => {
            const nextAgent = e.target.value as Agent;
            onChange({
              agent: nextAgent,
              model: defaultModelFor(nextAgent),
              effort,
            });
          }}
        >
          {AGENTS.map((a) => (
            <option key={a} value={a}>
              {AGENT_LABELS[a]}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label>Model</label>
        <select
          value={modelKnown ? model : "__custom__"}
          onChange={(e) => {
            const v = e.target.value;
            onChange({
              agent,
              model: v === "__custom__" ? "" : v,
              effort,
            });
          }}
        >
          {models.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
          <option value="__custom__">Custom…</option>
        </select>
        {!modelKnown && (
          <input
            type="text"
            placeholder="model id"
            value={model}
            onChange={(e) => onChange({ agent, model: e.target.value, effort })}
          />
        )}
      </div>

      <div className="field">
        <label>Effort</label>
        <select
          value={effort}
          onChange={(e) =>
            onChange({ agent, model, effort: e.target.value as Effort })
          }
        >
          {EFFORTS.map((ef) => (
            <option key={ef} value={ef}>
              {ef}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
