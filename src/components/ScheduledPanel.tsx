import { useApp } from "../state/AppContext";
import { formatInstant } from "../lib/timezones";
import { Modal } from "./Modal";
import type { ScheduledMessage } from "../types";

interface Props {
  onClose: () => void;
}

export function ScheduledPanel({ onClose }: Props) {
  const { schedules, profile, updateSchedule, removeSchedule } = useApp();
  const tz = profile?.timeZone ?? "UTC";

  const sorted = [...schedules].sort((a, b) => {
    // Pending first (soonest first), then everything else by fireAt desc.
    const aPending = a.status === "pending";
    const bPending = b.status === "pending";
    if (aPending !== bPending) return aPending ? -1 : 1;
    return aPending ? a.fireAt - b.fireAt : b.fireAt - a.fireAt;
  });

  return (
    <Modal title="Scheduled messages" onClose={onClose}>
      {schedules.length === 0 ? (
        <p className="muted">
          Nothing scheduled. Use the 🕑 Schedule button in a chat to queue a
          message for later.
        </p>
      ) : (
        <ul className="sched-list">
          {sorted.map((s) => (
            <ScheduleRow
              key={s.id}
              s={s}
              tz={tz}
              onCancel={() => updateSchedule(s.id, { status: "canceled" })}
              onDelete={() => removeSchedule(s.id)}
            />
          ))}
        </ul>
      )}
      <p className="hint">
        Scheduled sends run only while this app is open in a browser tab.
      </p>
    </Modal>
  );
}

function ScheduleRow({
  s,
  tz,
  onCancel,
  onDelete,
}: {
  s: ScheduledMessage;
  tz: string;
  onCancel: () => void;
  onDelete: () => void;
}) {
  return (
    <li className={`sched-row ${s.status}`}>
      <div className="sched-row-top">
        <span className={`sched-status ${s.status}`}>{s.status}</span>
        <span className="sched-when">{formatInstant(s.fireAt, tz)}</span>
      </div>
      <div className="sched-to muted">
        {s.projectLabel} / {s.workspaceLabel} / {s.sessionLabel}
      </div>
      <div className="sched-msg">{s.message}</div>
      {s.error && <div className="error inline">{s.error}</div>}
      <div className="sched-row-actions">
        {s.status === "pending" && (
          <button className="ghost small" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button className="ghost small danger" onClick={onDelete}>
          Delete
        </button>
      </div>
    </li>
  );
}
