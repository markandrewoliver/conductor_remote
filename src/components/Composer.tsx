import { useState } from "react";

interface ComposerProps {
  disabled?: boolean;
  onSend: (message: string) => Promise<void> | void;
  onSchedule: (message: string) => void;
}

export function Composer({ disabled, onSend, onSchedule }: ComposerProps) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  async function send() {
    const msg = text.trim();
    if (!msg || sending) return;
    setSending(true);
    try {
      await onSend(msg);
      setText("");
    } finally {
      setSending(false);
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends; Shift+Enter inserts a newline.
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void send();
    }
  }

  const canAct = !!text.trim() && !sending && !disabled;

  return (
    <div className="composer">
      <textarea
        className="composer-input"
        placeholder="Message the agent…  (Enter to send, Shift+Enter for a new line)"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKeyDown}
        rows={3}
      />
      <div className="composer-actions">
        <button
          type="button"
          className="ghost"
          disabled={!text.trim()}
          onClick={() => onSchedule(text.trim())}
          title="Schedule this message to send later"
        >
          🕑 Schedule…
        </button>
        <button
          type="button"
          className="primary"
          disabled={!canAct}
          onClick={() => void send()}
        >
          {sending ? "Sending…" : "Send"}
        </button>
      </div>
    </div>
  );
}
