import { useState } from "react";
import { useApp } from "../state/AppContext";
import { makeId } from "../lib/storage";
import {
  nowLocalInputValue,
  offsetLabel,
  wallClockToEpoch,
} from "../lib/timezones";
import { Modal } from "./Modal";
import type { ChatTarget } from "./ChatView";

interface Props {
  target: ChatTarget;
  initialMessage?: string;
  onClose: () => void;
  onScheduled: () => void;
}

export function ScheduleModal({
  target,
  initialMessage,
  onClose,
  onScheduled,
}: Props) {
  const { profile, addSchedule } = useApp();
  const tz = profile?.timeZone ?? "UTC";
  const [message, setMessage] = useState(initialMessage ?? "");
  // Default the picker to 5 minutes out in the user's zone.
  const [when, setWhen] = useState(() => nowLocalInputValue(tz, 5));
  const [error, setError] = useState<string | null>(null);

  function submit() {
    const msg = message.trim();
    if (!msg) {
      setError("Enter a message to schedule.");
      return;
    }
    const fireAt = wallClockToEpoch(when, tz);
    if (fireAt == null) {
      setError("Pick a valid date and time.");
      return;
    }
    if (fireAt <= Date.now()) {
      setError("Pick a time in the future.");
      return;
    }
    addSchedule({
      id: makeId("sched"),
      sessionId: target.sessionId,
      sessionLabel: target.sessionLabel,
      workspaceLabel: target.workspaceLabel,
      projectLabel: target.projectLabel,
      message: msg,
      fireAt,
      createdAt: Date.now(),
      status: "pending",
    });
    onScheduled();
  }

  return (
    <Modal
      title="Schedule a message"
      onClose={onClose}
      footer={
        <>
          <button className="ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="primary" onClick={submit}>
            Schedule
          </button>
        </>
      }
    >
      <div className="sched-target muted">
        To <strong>{target.sessionLabel}</strong> · {target.projectLabel} /{" "}
        {target.workspaceLabel}
      </div>

      <div className="field">
        <label>Message</label>
        <textarea
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="What should the agent do?"
          autoFocus
        />
      </div>

      <div className="field">
        <label>
          Send at ({tz} {offsetLabel(tz)})
        </label>
        <input
          type="datetime-local"
          value={when}
          min={nowLocalInputValue(tz, 0)}
          onChange={(e) => setWhen(e.target.value)}
        />
        <p className="hint">
          Fires at this time in your profile timezone. Because this app runs
          only in your browser, a tab must be open for scheduled messages to
          send — anything due while closed sends the next time you open the app.
        </p>
      </div>

      {error && <div className="error">{error}</div>}
    </Modal>
  );
}
