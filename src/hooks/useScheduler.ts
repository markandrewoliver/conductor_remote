import { useEffect, useRef } from "react";
import { useApp, useClientRef } from "../state/AppContext";
import { errText } from "../lib/errors";

const TICK_MS = 15_000;

// Client-side scheduler. Because this app has no server, scheduled messages can
// only fire while the app is open in a browser tab. This hook runs a timer that
// sends any pending message whose fire time has passed (including ones that came
// due while the tab was closed, which fire on the next open).
export function useScheduler() {
  const { schedules, updateSchedule } = useApp();
  const clientRef = useClientRef();

  // Keep the latest schedules in a ref so the interval closure stays stable.
  const schedulesRef = useRef(schedules);
  useEffect(() => {
    schedulesRef.current = schedules;
  }, [schedules]);

  // Guard against firing the same message twice while a send is in flight.
  const inFlight = useRef<Set<string>>(new Set());

  useEffect(() => {
    let stopped = false;

    async function fireDue() {
      const client = clientRef.current;
      if (!client || stopped) return;
      const now = Date.now();
      const due = schedulesRef.current.filter(
        (s) =>
          s.status === "pending" &&
          s.fireAt <= now &&
          !inFlight.current.has(s.id),
      );
      for (const s of due) {
        inFlight.current.add(s.id);
        try {
          await client.sendMessage(s.sessionId, s.message);
          updateSchedule(s.id, { status: "sent", sentAt: Date.now() });
        } catch (err) {
          updateSchedule(s.id, { status: "failed", error: errText(err) });
        } finally {
          inFlight.current.delete(s.id);
        }
      }
    }

    // Fire once shortly after mount to catch anything already due, then poll.
    const first = setTimeout(fireDue, 1000);
    const interval = setInterval(fireDue, TICK_MS);
    return () => {
      stopped = true;
      clearTimeout(first);
      clearInterval(interval);
    };
  }, [clientRef, updateSchedule]);
}
