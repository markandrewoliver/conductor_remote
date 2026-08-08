import { useState } from "react";
import { ConductorClient, ConductorError } from "../api/conductor";
import { makeDefaultProfile } from "../lib/storage";
import { useApp } from "../state/AppContext";

export function Login() {
  const { signIn } = useApp();
  const [apiKey, setApiKey] = useState("");
  const [proxyPrefix, setProxyPrefix] = useState("");
  const [showProxy, setShowProxy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const key = apiKey.trim();
    if (!key) {
      setError("Enter your Conductor API key.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const client = new ConductorClient({
        apiKey: key,
        proxyPrefix: proxyPrefix.trim(),
      });
      // Validate the key against /me before storing anything.
      const me = await client.me();
      const profile = makeDefaultProfile(key);
      profile.proxyPrefix = proxyPrefix.trim();
      signIn(profile, me);
    } catch (err) {
      if (err instanceof ConductorError) {
        setError(
          err.status === 401 || err.status === 403
            ? "That key was rejected by Conductor. Double-check you copied the full key."
            : err.message,
        );
      } else {
        setError(err instanceof Error ? err.message : String(err));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login">
      <div className="login-card">
        <div className="brand">
          <span className="brand-mark" aria-hidden>
            🎼
          </span>
          <h1>Conductor Console</h1>
        </div>
        <p className="muted">
          A browser console for{" "}
          <a
            href="https://www.conductor.build"
            target="_blank"
            rel="noreferrer"
          >
            Conductor
          </a>
          . Sign in with your Conductor API key to manage your projects,
          workspaces and agent chats — and schedule messages.
        </p>

        <form onSubmit={handleSubmit}>
          <label htmlFor="apiKey">Conductor API key</label>
          <input
            id="apiKey"
            type="password"
            autoComplete="off"
            spellCheck={false}
            placeholder="sk-cond-…"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            disabled={busy}
          />

          {showProxy ? (
            <div className="field">
              <label htmlFor="proxy">CORS proxy prefix (optional)</label>
              <input
                id="proxy"
                type="text"
                autoComplete="off"
                spellCheck={false}
                placeholder="https://my-proxy.example/"
                value={proxyPrefix}
                onChange={(e) => setProxyPrefix(e.target.value)}
                disabled={busy}
              />
              <p className="hint">
                Prepended to every API URL. Only needed if the browser blocks
                direct calls to <code>api.conductor.build</code> (CORS).
              </p>
            </div>
          ) : (
            <button
              type="button"
              className="linklike"
              onClick={() => setShowProxy(true)}
            >
              Having connection trouble? Add a CORS proxy →
            </button>
          )}

          {error && <div className="error">{error}</div>}

          <button className="primary" type="submit" disabled={busy}>
            {busy ? "Verifying…" : "Sign in"}
          </button>
        </form>

        <details className="help" open>
          <summary>Where do I find my API key?</summary>
          <ol>
            <li>
              You need a <strong>Conductor Pro</strong> account.
            </li>
            <li>
              Go to{" "}
              <a
                href="https://app.conductor.build/users/api-keys"
                target="_blank"
                rel="noreferrer"
              >
                app.conductor.build/users/api-keys
              </a>
              .
            </li>
            <li>
              Create a new API key and copy it (you usually only see the full
              key once).
            </li>
            <li>Paste it above and click Sign in.</li>
          </ol>
          <p className="hint">
            Your key is stored only in this browser (localStorage) and sent
            directly to Conductor to authenticate your requests. It never
            touches any server we control — there isn't one. Sign out any time
            to erase it from this device.
          </p>
        </details>
      </div>
    </div>
  );
}
