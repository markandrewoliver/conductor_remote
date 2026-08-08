import { useState } from "react";
import { useApp } from "./state/AppContext";
import { useScheduler } from "./hooks/useScheduler";
import { Login } from "./components/Login";
import { Sidebar } from "./components/Sidebar";
import { ChatView, type ChatTarget } from "./components/ChatView";
import { ScheduleModal } from "./components/ScheduleModal";
import { ScheduledPanel } from "./components/ScheduledPanel";
import { Profile } from "./components/Profile";

export function App() {
  const { profile } = useApp();
  if (!profile) return <Login />;
  return <Console />;
}

function Console() {
  const { schedules } = useApp();
  // Run the client-side scheduler for the whole authenticated session.
  useScheduler();

  const [active, setActive] = useState<ChatTarget | null>(null);
  const [showProfile, setShowProfile] = useState(false);
  const [showSchedules, setShowSchedules] = useState(false);
  const [scheduleFor, setScheduleFor] = useState<{
    target: ChatTarget;
    message: string;
  } | null>(null);

  const pendingCount = schedules.filter((s) => s.status === "pending").length;

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-brand">
          <span aria-hidden>🎼</span>
          <strong>Conductor Console</strong>
        </div>
        <div className="topbar-actions">
          <button className="ghost" onClick={() => setShowSchedules(true)}>
            🕑 Scheduled
            {pendingCount > 0 && <span className="badge">{pendingCount}</span>}
          </button>
          <button className="ghost" onClick={() => setShowProfile(true)}>
            ⚙️ Profile
          </button>
        </div>
      </header>

      <div className="app-body">
        <Sidebar
          activeSessionId={active?.sessionId ?? null}
          onSelectSession={setActive}
        />
        <main className="main">
          {active ? (
            <ChatView
              key={active.sessionId}
              target={active}
              onScheduleForSession={(message, target) =>
                setScheduleFor({ target, message })
              }
            />
          ) : (
            <EmptyState />
          )}
        </main>
      </div>

      {showProfile && <Profile onClose={() => setShowProfile(false)} />}
      {showSchedules && (
        <ScheduledPanel onClose={() => setShowSchedules(false)} />
      )}
      {scheduleFor && (
        <ScheduleModal
          target={scheduleFor.target}
          initialMessage={scheduleFor.message}
          onClose={() => setScheduleFor(null)}
          onScheduled={() => {
            setScheduleFor(null);
            setShowSchedules(true);
          }}
        />
      )}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="empty-state">
      <div className="empty-inner">
        <span className="empty-mark" aria-hidden>
          🎼
        </span>
        <h2>Pick a chat to get started</h2>
        <p className="muted">
          Expand a project in the sidebar to see its workspaces and agent chats,
          or create a new workspace with the ＋ button.
        </p>
      </div>
    </div>
  );
}
