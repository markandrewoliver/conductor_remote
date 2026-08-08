import { useState } from "react";

// The Conductor transcript's `content` field is unspecified in the contract
// (`any`), and `type` is a free-form string. Agent transcripts vary by agent
// (claude / codex / cursor), so we render defensively: pull text out of the
// common shapes, and fall back to pretty-printed JSON for anything unexpected.

export function MessageContent({ content }: { content: unknown }) {
  const parts = normalize(content);
  return (
    <div className="msg-content">
      {parts.map((p, i) => (
        <ContentPart key={i} part={p} />
      ))}
    </div>
  );
}

type Part =
  | { kind: "text"; text: string }
  | { kind: "code"; text: string; lang?: string }
  | { kind: "tool"; label: string; detail: string }
  | { kind: "json"; value: unknown };

function ContentPart({ part }: { part: Part }) {
  if (part.kind === "text") {
    return <p className="msg-text">{part.text}</p>;
  }
  if (part.kind === "code") {
    return (
      <pre className="msg-code">
        <code>{part.text}</code>
      </pre>
    );
  }
  if (part.kind === "tool") {
    return <ToolBlock label={part.label} detail={part.detail} />;
  }
  return <Collapsible value={part.value} />;
}

function ToolBlock({ label, detail }: { label: string; detail: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="msg-tool">
      <button className="msg-tool-head" onClick={() => setOpen((o) => !o)}>
        <span className="tool-icon" aria-hidden>
          🔧
        </span>
        <span className="tool-label">{label}</span>
        <span className="tool-toggle">{open ? "hide" : "show"}</span>
      </button>
      {open && detail && (
        <pre className="msg-code">
          <code>{detail}</code>
        </pre>
      )}
    </div>
  );
}

function Collapsible({ value }: { value: unknown }) {
  const [open, setOpen] = useState(false);
  const text = safeStringify(value);
  return (
    <div className="msg-json">
      <button className="msg-tool-head" onClick={() => setOpen((o) => !o)}>
        <span className="tool-label">Raw content</span>
        <span className="tool-toggle">{open ? "hide" : "show"}</span>
      </button>
      {open && (
        <pre className="msg-code">
          <code>{text}</code>
        </pre>
      )}
    </div>
  );
}

// ---- normalization ------------------------------------------------------

function normalize(content: unknown): Part[] {
  if (content == null) return [{ kind: "text", text: "" }];

  if (typeof content === "string") {
    return [{ kind: "text", text: content }];
  }

  if (Array.isArray(content)) {
    const parts: Part[] = [];
    for (const item of content) parts.push(...normalizeItem(item));
    return parts.length ? parts : [{ kind: "text", text: "" }];
  }

  if (typeof content === "object") {
    return normalizeItem(content);
  }

  return [{ kind: "text", text: String(content) }];
}

function normalizeItem(item: unknown): Part[] {
  if (item == null) return [];
  if (typeof item === "string") return [{ kind: "text", text: item }];
  if (typeof item !== "object") return [{ kind: "text", text: String(item) }];

  const obj = item as Record<string, unknown>;
  const type = typeof obj.type === "string" ? obj.type.toLowerCase() : "";

  // Text-bearing shapes across agents: {text}, {content:"..."}, {message},
  // {delta:{text}}.
  const text = firstString(
    obj.text,
    obj.content,
    obj.message,
    (obj.delta as Record<string, unknown> | undefined)?.text,
  );

  if (type.includes("tool") || obj.name || obj.tool || obj.toolName) {
    const label =
      firstString(obj.name, obj.tool, obj.toolName, obj.title) ??
      (type || "tool");
    const detail =
      firstString(text) ??
      safeStringify(obj.input ?? obj.arguments ?? obj.args ?? obj.result ?? obj);
    return [{ kind: "tool", label: `${prettyType(type)} · ${label}`, detail }];
  }

  if (text != null) {
    return [{ kind: "text", text }];
  }

  // Nested content array (e.g. { role, content: [...] }).
  if (Array.isArray(obj.content)) {
    return normalize(obj.content);
  }

  return [{ kind: "json", value: obj }];
}

function prettyType(t: string): string {
  if (!t) return "tool";
  return t.replace(/[_-]/g, " ");
}

function firstString(...vals: unknown[]): string | undefined {
  for (const v of vals) {
    if (typeof v === "string" && v.length > 0) return v;
  }
  return undefined;
}

function safeStringify(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

// Classify a message's role from its free-form `type` for styling/layout.
export function roleForType(type: string): "user" | "agent" | "system" {
  const t = (type || "").toLowerCase();
  if (t.includes("user") || t.includes("human") || t.includes("prompt")) {
    return "user";
  }
  if (t.includes("system") || t.includes("error")) return "system";
  return "agent";
}
