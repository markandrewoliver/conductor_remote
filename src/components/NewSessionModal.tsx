import { useState } from "react";
import { useApp } from "../state/AppContext";
import type { Agent, Effort } from "../types";
import { Modal } from "./Modal";
import { AgentModelPicker } from "./AgentModelPicker";
import { errText } from "../lib/errors";

interface Props {
  workspaceId: string;
  workspaceName: string;
  onClose: () => void;
  onCreated: (session: { id: string; name: string }) => void;
}

// Adds another agent chat (session) to an existing workspace.
export function NewSessionModal({
  workspaceId,
  workspaceName,
  onClose,
  onCreated,
}: Props) {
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
      const res = await client.createSession({
        workspaceId,
        name: name.trim() || undefined,
        agent,
        model: model.trim() || undefined,
        effort,
      });
      onCreated({ id: res.id, name: res.name || name.trim() || "chat" });
    } catch (err) {
      setError(errText(err));
      setBusy(false);
    }
  }

  return (
    <Modal
      title={`New chat in ${workspaceName}`}
      onClose={onClose}
      footer={
        <>
          <button className="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className="primary" onClick={() => void submit()} disabled={busy}>
            {busy ? "Creating…" : "Create chat"}
          </button>
        </>
      }
    >
      <div className="field">
        <label>Chat name</label>
        <input
          type="text"
          placeholder="optional"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />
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
