import { useCallback, useEffect, useRef, useState } from "react";
import { ConductorError } from "../api/conductor";
import { useApp } from "../state/AppContext";
import type { Message, SessionStatusValue } from "../types";
import { MessageContent, roleForType } from "./MessageContent";
import { Composer } from "./Composer";

export interface ChatTarget {
  sessionId: string;
  sessionLabel: string;
  workspaceLabel: string;
  projectLabel: string;
}

interface ChatViewProps {
  target: ChatTarget;
  onScheduleForSession: (message: string, target: ChatTarget) => void;
}

const POLL_MS = 4000;

export function ChatView({ target, onScheduleForSession }: ChatViewProps) {
  const { client } = useApp();
  const [messages, setMessages] = useState<Message[]>([]);
  const [status, setStatus] = useState<SessionStatusValue | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);

  const listRef = useRef<HTMLDivElement>(null);
  const lastIdRef = useRef<string | null>(null);
  const atBottomRef = useRef(true);
  const sessionId = target.sessionId;

  // Track whether the user is scrolled to the bottom so we only auto-scroll
  // when they haven't scrolled up to read history.
  const onScroll = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    atBottomRef.current =
      el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  }, []);

  const scrollToBottom = useCallback(() => {
    const el = listRef.current;
    if (el && atBottomRef.current) el.scrollTop = el.scrollHeight;
  }, []);

  // Load the full transcript when the session changes.
  useEffect(() => {
    if (!client) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setMessages([]);
    lastIdRef.current = null;
    atBottomRef.current = true;

    (async () => {
      try {
        const collected: Message[] = [];
        let offset = 0;
        // Page through the transcript (newest sessions are small; cap to be safe).
        for (let i = 0; i < 20; i++) {
          const page = await client.listMessages(sessionId, {
            limit: 100,
            offset,
          });
          collected.push(...page.data);
          if (!page.hasMore || page.data.length === 0) break;
          offset += page.data.length;
        }
        if (cancelled) return;
        collected.sort((a, b) => a.sessionIndex - b.sessionIndex);
        setMessages(collected);
        lastIdRef.current = collected[collected.length - 1]?.id ?? null;
      } catch (err) {
        if (!cancelled) setError(errText(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [client, sessionId]);

  // Auto-scroll after messages render.
  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // Poll for new messages and status.
  useEffect(() => {
    if (!client) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;

    async function tick() {
      if (stop || !client) return;
      try {
        const [statusRes, msgRes] = await Promise.all([
          client.getSessionStatus(sessionId).catch(() => null),
          client.listMessages(sessionId, {
            after: lastIdRef.current ?? undefined,
            limit: 100,
          }),
        ]);
        if (stop) return;
        if (statusRes) setStatus(statusRes.status);
        if (msgRes.data.length) {
          const incoming = [...msgRes.data].sort(
            (a, b) => a.sessionIndex - b.sessionIndex,
          );
          setMessages((prev) => {
            const seen = new Set(prev.map((m) => m.id));
            const merged = [...prev];
            for (const m of incoming) if (!seen.has(m.id)) merged.push(m);
            merged.sort((a, b) => a.sessionIndex - b.sessionIndex);
            lastIdRef.current = merged[merged.length - 1]?.id ?? null;
            return merged;
          });
        }
      } catch {
        // Transient poll failures are ignored; the next tick retries.
      } finally {
        if (!stop) timer = setTimeout(tick, POLL_MS);
      }
    }

    timer = setTimeout(tick, POLL_MS);
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [client, sessionId]);

  const handleSend = useCallback(
    async (message: string) => {
      if (!client) return;
      setSendError(null);
      // Optimistically show the user's message; the transcript poll will
      // reconcile it with the server copy.
      const optimistic: Message = {
        id: `local_${Date.now()}`,
        sessionId,
        sessionIndex: Number.MAX_SAFE_INTEGER,
        type: "user",
        content: message,
        receivedAt: new Date().toISOString(),
      };
      atBottomRef.current = true;
      setMessages((prev) => [...prev, optimistic]);
      try {
        await client.sendMessage(sessionId, message);
        setStatus("working");
      } catch (err) {
        setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
        setSendError(errText(err));
      }
    },
    [client, sessionId],
  );

  const handleCancel = useCallback(async () => {
    if (!client) return;
    try {
      await client.cancelSession(sessionId);
      setStatus("idle");
    } catch (err) {
      setSendError(errText(err));
    }
  }, [client, sessionId]);

  return (
    <section className="chat">
      <header className="chat-head">
        <div className="chat-title">
          <div className="crumbs">
            <span>{target.projectLabel}</span>
            <span className="sep">/</span>
            <span>{target.workspaceLabel}</span>
          </div>
          <h2>{target.sessionLabel}</h2>
        </div>
        <div className="chat-head-right">
          <StatusBadge status={status} />
          {status === "working" && (
            <button className="ghost small" onClick={() => void handleCancel()}>
              Stop
            </button>
          )}
        </div>
      </header>

      <div className="chat-messages" ref={listRef} onScroll={onScroll}>
        {loading && <div className="chat-empty muted">Loading transcript…</div>}
        {error && !loading && <div className="error inline">{error}</div>}
        {!loading && !error && messages.length === 0 && (
          <div className="chat-empty muted">
            No messages yet. Send the first one below.
          </div>
        )}
        {messages.map((m) => (
          <MessageBubble key={m.id} message={m} />
        ))}
      </div>

      {sendError && <div className="error inline">{sendError}</div>}

      <Composer
        onSend={handleSend}
        onSchedule={(msg) => onScheduleForSession(msg, target)}
      />
    </section>
  );
}

function MessageBubble({ message }: { message: Message }) {
  const role = roleForType(message.type);
  return (
    <div className={`bubble-row ${role}`}>
      <div className={`bubble ${role}`}>
        <div className="bubble-meta">
          <span className="bubble-type">{message.type || role}</span>
          <span className="bubble-time">{formatTime(message.receivedAt)}</span>
        </div>
        <MessageContent content={message.content} />
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: SessionStatusValue | null }) {
  if (!status) return null;
  const label =
    status === "working"
      ? "Working"
      : status === "error"
        ? "Error"
        : "Idle";
  return <span className={`status-badge ${status}`}>{label}</span>;
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function errText(err: unknown): string {
  if (err instanceof ConductorError) return err.message;
  return err instanceof Error ? err.message : String(err);
}
