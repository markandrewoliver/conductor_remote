// Types mirror the Conductor OpenAPI v0 contract
// (https://api.conductor.build/v0/openapi.json). The API is in beta, so shapes
// may drift; the client renders defensively where the contract is loose
// (notably message `content`, which is unspecified/`any`).

export type Agent = "claude" | "codex" | "cursor" | "acp";

export type Effort =
  | "none"
  | "low"
  | "medium"
  | "high"
  | "xhigh"
  | "max"
  | "ultra";

export interface Project {
  id: string;
  name: string;
  gitRemote: string;
}

export interface Workspace {
  id: string;
  name: string;
  createdAt: string;
  deepLink: string;
  creatorId?: string;
  lastActivityAt?: string;
}

export interface Session {
  id: string;
  deepLink: string;
  name?: string;
  model?: string;
  resolvedModel?: string;
  effort?: string;
  fastMode?: boolean;
  archivedAt?: string;
}

export type SessionStatusValue = "idle" | "working" | "error";

export interface SessionStatus {
  workspaceId: string;
  sessionId: string;
  status: SessionStatusValue;
  updatedAt: string;
  errorMessage?: string;
  lastError?: string;
  lastErrorAt?: string;
}

export type WorkspaceStatusValue =
  | "initializing"
  | "ready"
  | "sleeping"
  | "archived"
  | "deleted"
  | "updating";

export interface WorkspaceStatus {
  workspaceId: string;
  status: WorkspaceStatusValue;
  lifecycleStep?: string;
  updatedAt: string;
  errorMessage?: string;
}

// Transcript message. `type` is a free-form string in the contract (e.g.
// "user", "assistant", "tool_use", ...) and `content` is unspecified.
export interface Message {
  id: string;
  sessionId: string;
  sessionIndex: number;
  type: string;
  content: unknown;
  receivedAt: string;
}

export interface Me {
  userId: string;
  email?: string;
  organizationId?: string;
  workspaceId?: string;
  authMethod: "api-key" | "access-jwt" | "legacy-api-token";
  apiKey?: { id: string };
}

export interface Paginated<T> {
  data: T[];
  offset: number;
  hasMore: boolean;
}

export interface CreateWorkspaceInput {
  projectId: string;
  name?: string;
  sessionName?: string;
  branch?: string;
  agent: Agent;
  model?: string;
  effort?: Effort;
}

export interface CreateWorkspaceResult {
  workspaceId: string;
  sessionId: string;
  deepLink: string;
}

export interface CreateSessionInput {
  workspaceId: string;
  name?: string;
  agent: Agent;
  model?: string;
  effort?: Effort;
  fastMode?: boolean;
}

// A message the user has scheduled to be sent to a session at a future time.
export interface ScheduledMessage {
  id: string;
  sessionId: string;
  // Denormalized labels so the schedule list is readable without extra lookups.
  sessionLabel: string;
  workspaceLabel: string;
  projectLabel: string;
  message: string;
  // Epoch millis (UTC) at which the message should fire.
  fireAt: number;
  createdAt: number;
  status: "pending" | "sent" | "failed" | "canceled";
  error?: string;
  sentAt?: number;
}

export interface UserProfile {
  apiKey: string;
  timeZone: string;
  // Optional CORS proxy prefix, prepended to every API URL. Empty = call the
  // Conductor API directly.
  proxyPrefix: string;
  // Preferred defaults for creating new workspaces/sessions.
  defaultAgent: Agent;
  defaultModel: string;
  defaultEffort: Effort;
}
