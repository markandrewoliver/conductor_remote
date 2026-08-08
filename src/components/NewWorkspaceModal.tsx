import { useState } from "react";
import { useApp } from "../state/AppContext";
import type { Agent, Effort, Project } from "../types";
import { Modal } from "./Modal";
import { AgentModelPicker } from "./AgentModelPicker";
import { errText } from "../lib/errors";

interface Props {
  project: Project;
  onClose: () => void;
  onCreated: (result: {
    workspaceId: string;
    sessionId: string;
    name: string;
  }) => void;
}

// Creating a workspace also creates its first session (per the contract).
export function NewWorkspaceModal({ project, onClose, onCreated }: Props) {
  const { client, profile } = useApp();
  const [name, setName] = useState("");
  const [agent, setAgent] = useState<Agent>(profile?.defaultAgent ?? "claude");
  const [model, setModel] = useState(profile?.defaultModel ?? "opus");
  const [effort, setEffort] = useState<Effort>(profile?.defaultEffort ?? "medium");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!client) return;
    setBusy(true);
    setError(null);
    try {
      const res = await client.createWorkspace({
        projectId: project.id,
        name: name.trim() || undefined,
        agent,
        model: model.trim() || undefined,
        effort,
      });
      onCreated({
        workspaceId: res.workspaceId,
        sessionId: res.sessionId,
        name: name.trim() || "workspace",
      });
    } catch (err) {
      setError(errText(err));
      setBusy(false);
    }
  }

  return (
    <Modal
      title={`New workspace in ${project.name}`}
      onClose={onClose}
      footer={
        <>
          <button className="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className="primary" onClick={() => void submit()} disabled={busy}>
            {busy ? "Creating…" : "Create workspace"}
          </button>
        </>
      }
    >
      <div className="field">
        <label>Workspace name</label>
        <input
          type="text"
          placeholder="e.g. fix-login-redirect"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />
        <p className="hint">
          Names the workspace and its git branch. Leave blank for a random name.
        </p>
      </div>

      <AgentModelPicker
        agent={agent}
        model={model}
        effort={effort}
        onChange={(n) => {
          setAgent(n.agent);
          setModel(n.model);
          setEffort(n.effort);
        }}
      />

      {error && <div className="error">{error}</div>}
    </Modal>
  );
}
