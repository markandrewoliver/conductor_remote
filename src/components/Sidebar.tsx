import { useCallback, useEffect, useState } from "react";
import { useApp } from "../state/AppContext";
import type { Project, Session, Workspace } from "../types";
import type { ChatTarget } from "./ChatView";
import { NewWorkspaceModal } from "./NewWorkspaceModal";
import { NewSessionModal } from "./NewSessionModal";
import { errText } from "../lib/errors";

interface SidebarProps {
  activeSessionId: string | null;
  onSelectSession: (target: ChatTarget) => void;
}

export function Sidebar({ activeSessionId, onSelectSession }: SidebarProps) {
  const { client } = useApp();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [expandedProjects, setExpandedProjects] = useState<Set<string>>(
    new Set(),
  );

  const loadProjects = useCallback(async () => {
    if (!client) return;
    setLoading(true);
    setError(null);
    try {
      const collected: Project[] = [];
      let offset = 0;
      for (let i = 0; i < 20; i++) {
        const page = await client.listProjects({ limit: 100, offset });
        collected.push(...page.data);
        if (!page.hasMore || page.data.length === 0) break;
        offset += page.data.length;
      }
      setProjects(collected);
    } catch (err) {
      setError(errText(err));
    } finally {
      setLoading(false);
    }
  }, [client]);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  const toggleProject = (id: string) => {
    setExpandedProjects((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-head">
        <h2>Projects</h2>
        <button
          className="icon-btn"
          title="Refresh"
          onClick={() => void loadProjects()}
        >
          ⟳
        </button>
      </div>

      <div className="sidebar-scroll">
        {loading && <div className="muted pad">Loading projects…</div>}
        {error && !loading && <div className="error inline">{error}</div>}
        {!loading && !error && projects.length === 0 && (
          <div className="muted pad">
            No projects found for this account.
          </div>
        )}
        {projects.map((p) => (
          <ProjectNode
            key={p.id}
            project={p}
            expanded={expandedProjects.has(p.id)}
            onToggle={() => toggleProject(p.id)}
            activeSessionId={activeSessionId}
            onSelectSession={onSelectSession}
          />
        ))}
      </div>
    </aside>
  );
}

interface ProjectNodeProps {
  project: Project;
  expanded: boolean;
  onToggle: () => void;
  activeSessionId: string | null;
  onSelectSession: (target: ChatTarget) => void;
}

function ProjectNode({
  project,
  expanded,
  onToggle,
  activeSessionId,
  onSelectSession,
}: ProjectNodeProps) {
  const { client } = useApp();
  const [workspaces, setWorkspaces] = useState<Workspace[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedWs, setExpandedWs] = useState<Set<string>>(new Set());
  const [showNewWs, setShowNewWs] = useState(false);

  const load = useCallback(async () => {
    if (!client) return;
    setLoading(true);
    setError(null);
    try {
      const collected: Workspace[] = [];
      let offset = 0;
      for (let i = 0; i < 20; i++) {
        const page = await client.listProjectWorkspaces(project.id, {
          limit: 100,
          offset,
        });
        collected.push(...page.data);
        if (!page.hasMore || page.data.length === 0) break;
        offset += page.data.length;
      }
      collected.sort((a, b) =>
        (b.lastActivityAt ?? b.createdAt).localeCompare(
          a.lastActivityAt ?? a.createdAt,
        ),
      );
      setWorkspaces(collected);
    } catch (err) {
      setError(errText(err));
    } finally {
      setLoading(false);
    }
  }, [client, project.id]);

  // Lazy-load workspaces the first time the project is expanded.
  useEffect(() => {
    if (expanded && workspaces === null && !loading) void load();
  }, [expanded, workspaces, loading, load]);

  const toggleWs = (id: string) => {
    setExpandedWs((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="tree-project">
      <div className="row project-row">
        <button className="row-main" onClick={onToggle}>
          <span className="chevron">{expanded ? "▾" : "▸"}</span>
          <span className="row-icon" aria-hidden>
            📁
          </span>
          <span className="row-label" title={project.gitRemote}>
            {project.name}
          </span>
        </button>
        <button
          className="icon-btn"
          title="New workspace"
          onClick={() => setShowNewWs(true)}
        >
          ＋
        </button>
      </div>

      {expanded && (
        <div className="tree-children">
          {loading && <div className="muted pad-sm">Loading workspaces…</div>}
          {error && <div className="error inline">{error}</div>}
          {!loading && workspaces && workspaces.length === 0 && (
            <div className="muted pad-sm">
              No workspaces.{" "}
              <button className="linklike" onClick={() => setShowNewWs(true)}>
                Create one
              </button>
            </div>
          )}
          {workspaces?.map((w) => (
            <WorkspaceNode
              key={w.id}
              workspace={w}
              projectLabel={project.name}
              expanded={expandedWs.has(w.id)}
              onToggle={() => toggleWs(w.id)}
              activeSessionId={activeSessionId}
              onSelectSession={onSelectSession}
            />
          ))}
        </div>
      )}

      {showNewWs && (
        <NewWorkspaceModal
          project={project}
          onClose={() => setShowNewWs(false)}
          onCreated={(res) => {
            setShowNewWs(false);
            void load();
            onSelectSession({
              sessionId: res.sessionId,
              sessionLabel: res.name,
              workspaceLabel: res.name,
              projectLabel: project.name,
            });
          }}
        />
      )}
    </div>
  );
}

interface WorkspaceNodeProps {
  workspace: Workspace;
  projectLabel: string;
  expanded: boolean;
  onToggle: () => void;
  activeSessionId: string | null;
  onSelectSession: (target: ChatTarget) => void;
}

function WorkspaceNode({
  workspace,
  projectLabel,
  expanded,
  onToggle,
  activeSessionId,
  onSelectSession,
}: WorkspaceNodeProps) {
  const { client } = useApp();
  const [sessions, setSessions] = useState<Session[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showNewSession, setShowNewSession] = useState(false);

  const load = useCallback(async () => {
    if (!client) return;
    setLoading(true);
    setError(null);
    try {
      const collected: Session[] = [];
      let offset = 0;
      for (let i = 0; i < 20; i++) {
        const page = await client.listWorkspaceSessions(workspace.id, {
          limit: 100,
          offset,
        });
        collected.push(...page.data);
        if (!page.hasMore || page.data.length === 0) break;
        offset += page.data.length;
      }
      // Hide archived sessions from the tree.
      setSessions(collected.filter((s) => !s.archivedAt));
    } catch (err) {
      setError(errText(err));
    } finally {
      setLoading(false);
    }
  }, [client, workspace.id]);

  useEffect(() => {
    if (expanded && sessions === null && !loading) void load();
  }, [expanded, sessions, loading, load]);

  const select = (s: Session) =>
    onSelectSession({
      sessionId: s.id,
      sessionLabel: sessionLabel(s),
      workspaceLabel: workspace.name,
      projectLabel,
    });

  return (
    <div className="tree-workspace">
      <div className="row workspace-row">
        <button className="row-main" onClick={onToggle}>
          <span className="chevron">{expanded ? "▾" : "▸"}</span>
          <span className="row-icon" aria-hidden>
            🗂️
          </span>
          <span className="row-label">{workspace.name}</span>
        </button>
        <a
          className="icon-btn"
          href={workspace.deepLink}
          target="_blank"
          rel="noreferrer"
          title="Open in Conductor"
        >
          ↗
        </a>
        <button
          className="icon-btn"
          title="New chat"
          onClick={() => setShowNewSession(true)}
        >
          ＋
        </button>
      </div>

      {expanded && (
        <div className="tree-children">
          {loading && <div className="muted pad-sm">Loading chats…</div>}
          {error && <div className="error inline">{error}</div>}
          {!loading && sessions && sessions.length === 0 && (
            <div className="muted pad-sm">
              No chats.{" "}
              <button
                className="linklike"
                onClick={() => setShowNewSession(true)}
              >
                Start one
              </button>
            </div>
          )}
          {sessions?.map((s) => (
            <button
              key={s.id}
              className={`row session-row ${
                activeSessionId === s.id ? "active" : ""
              }`}
              onClick={() => select(s)}
            >
              <span className="row-icon" aria-hidden>
                💬
              </span>
              <span className="row-label">{sessionLabel(s)}</span>
            </button>
          ))}
        </div>
      )}

      {showNewSession && (
        <NewSessionModal
          workspaceId={workspace.id}
          workspaceName={workspace.name}
          onClose={() => setShowNewSession(false)}
          onCreated={(session) => {
            setShowNewSession(false);
            void load();
            onSelectSession({
              sessionId: session.id,
              sessionLabel: session.name,
              workspaceLabel: workspace.name,
              projectLabel,
            });
          }}
        />
      )}
    </div>
  );
}

function sessionLabel(s: Session): string {
  return s.name || `chat ${s.id.slice(0, 8)}`;
}
