import { useMemo, useState } from "react";
import { ConductorClient } from "../api/conductor";
import { useApp } from "../state/AppContext";
import type { Agent, Effort } from "../types";
import {
  detectTimeZone,
  isValidTimeZone,
  listTimeZones,
  offsetLabel,
} from "../lib/timezones";
import { AgentModelPicker } from "./AgentModelPicker";
import { Modal } from "./Modal";
import { errText } from "../lib/errors";

interface Props {
  onClose: () => void;
}

export function Profile({ onClose }: Props) {
  const { profile, me, updateProfile, signOut } = useApp();
  const [apiKey, setApiKey] = useState(profile?.apiKey ?? "");
  const [timeZone, setTimeZone] = useState(profile?.timeZone ?? detectTimeZone());
  const [proxyPrefix, setProxyPrefix] = useState(profile?.proxyPrefix ?? "");
  const [agent, setAgent] = useState<Agent>(profile?.defaultAgent ?? "claude");
  const [model, setModel] = useState(profile?.defaultModel ?? "opus");
  const [effort, setEffort] = useState<Effort>(profile?.defaultEffort ?? "medium");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const zones = useMemo(() => listTimeZones(), []);

  async function save() {
    const key = apiKey.trim();
    if (!key) {
      setError("API key can't be empty.");
      return;
    }
    if (!isValidTimeZone(timeZone)) {
      setError("Pick a valid timezone.");
      return;
    }
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      // If the key or proxy changed, verify it works before persisting.
      const keyChanged = key !== profile?.apiKey;
      const proxyChanged = proxyPrefix.trim() !== (profile?.proxyPrefix ?? "");
      if (keyChanged || proxyChanged) {
        const client = new ConductorClient({
          apiKey: key,
          proxyPrefix: proxyPrefix.trim(),
        });
        await client.me();
      }
      updateProfile({
        apiKey: key,
        timeZone,
        proxyPrefix: proxyPrefix.trim(),
        defaultAgent: agent,
        defaultModel: model.trim() || model,
        defaultEffort: effort,
      });
      setSaved(true);
    } catch (err) {
      setError(errText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title="Profile & settings"
      onClose={onClose}
      footer={
        <>
          <button className="ghost danger" onClick={signOut}>
            Sign out
          </button>
          <div className="spacer" />
          <button className="ghost" onClick={onClose}>
            Close
          </button>
          <button className="primary" onClick={() => void save()} disabled={busy}>
            {busy ? "Saving…" : "Save changes"}
          </button>
        </>
      }
    >
      {me && (
        <div className="profile-me muted">
          Signed in as <strong>{me.email ?? me.userId}</strong>
          {me.organizationId ? ` · org ${me.organizationId}` : ""}
        </div>
      )}

      <div className="field">
        <label>Conductor API key</label>
        <input
          type="password"
          autoComplete="off"
          spellCheck={false}
          value={apiKey}
          onChange={(e) => {
            setApiKey(e.target.value);
            setSaved(false);
          }}
        />
        <p className="hint">
          Manage keys at{" "}
          <a
            href="https://app.conductor.build/users/api-keys"
            target="_blank"
            rel="noreferrer"
          >
            app.conductor.build/users/api-keys
          </a>
          . Changing the key re-verifies it before saving.
        </p>
      </div>

      <div className="field">
        <label>Timezone</label>
        <select
          value={timeZone}
          onChange={(e) => {
            setTimeZone(e.target.value);
            setSaved(false);
          }}
        >
          {zones.map((z) => (
            <option key={z} value={z}>
              {z} {offsetLabel(z)}
            </option>
          ))}
        </select>
        <p className="hint">
          Used for scheduling. Defaulted to your detected zone (
          {detectTimeZone()}), or US Eastern if none could be detected.
        </p>
      </div>

      <fieldset className="field">
        <legend>Defaults for new workspaces &amp; chats</legend>
        <AgentModelPicker
          agent={agent}
          model={model}
          effort={effort}
          onChange={(n) => {
            setAgent(n.agent);
            setModel(n.model);
            setEffort(n.effort);
            setSaved(false);
          }}
        />
      </fieldset>

      <details className="field">
        <summary>Advanced: CORS proxy</summary>
        <input
          type="text"
          placeholder="https://my-proxy.example/"
          value={proxyPrefix}
          onChange={(e) => {
            setProxyPrefix(e.target.value);
            setSaved(false);
          }}
        />
        <p className="hint">
          Prepended to every Conductor API URL. Leave blank to call the API
          directly. Only needed if your browser blocks cross-origin requests.
        </p>
      </details>

      {error && <div className="error">{error}</div>}
      {saved && !error && <div className="success">Saved.</div>}
    </Modal>
  );
}
