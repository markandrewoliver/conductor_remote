import type {
  CreateSessionInput,
  CreateWorkspaceInput,
  CreateWorkspaceResult,
  Me,
  Message,
  Paginated,
  Project,
  Session,
  SessionStatus,
  Workspace,
  WorkspaceStatus,
} from "../types";

export const DEFAULT_API_BASE = "https://api.conductor.build/v0";

// Error thrown for any non-2xx response. Surfaces the API's human-readable
// `userMessage` from a StructuredError when present.
export class ConductorError extends Error {
  status: number;
  code?: string;
  retryable?: boolean;

  constructor(
    message: string,
    status: number,
    opts: { code?: string; retryable?: boolean } = {},
  ) {
    super(message);
    this.name = "ConductorError";
    this.status = status;
    this.code = opts.code;
    this.retryable = opts.retryable;
  }
}

export interface ClientOptions {
  apiKey: string;
  // Base URL for the v0 API. Defaults to the public Conductor endpoint.
  base?: string;
  // Optional prefix prepended to every request URL (e.g. a CORS proxy).
  proxyPrefix?: string;
}

export class ConductorClient {
  private apiKey: string;
  private base: string;
  private proxyPrefix: string;

  constructor(opts: ClientOptions) {
    this.apiKey = opts.apiKey.trim();
    this.base = (opts.base ?? DEFAULT_API_BASE).replace(/\/+$/, "");
    this.proxyPrefix = opts.proxyPrefix ?? "";
  }

  // The origin without the `/v0` suffix — used for root-level routes like /me.
  private get origin(): string {
    return this.base.replace(/\/v0$/, "");
  }

  private buildUrl(path: string, query?: Record<string, unknown>): string {
    const isRoot = path.startsWith("/me");
    const root = isRoot ? this.origin : this.base;
    const url = new URL(root + path);
    if (query) {
      for (const [k, v] of Object.entries(query)) {
        if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
      }
    }
    const full = url.toString();
    return this.proxyPrefix ? this.proxyPrefix + full : full;
  }

  private async request<T>(
    method: string,
    path: string,
    opts: { query?: Record<string, unknown>; body?: unknown } = {},
  ): Promise<T> {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.apiKey}`,
      Accept: "application/json",
    };
    if (opts.body !== undefined) headers["Content-Type"] = "application/json";

    let res: Response;
    try {
      res = await fetch(this.buildUrl(path, opts.query), {
        method,
        headers,
        body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      });
    } catch (err) {
      // Network-level failure. In a purely static app the most common cause is
      // CORS: the Conductor API must allow the page's origin, or requests are
      // blocked by the browser before a response exists.
      throw new ConductorError(
        `Network request failed. If you are running this from a browser, the Conductor API may be blocking cross-origin (CORS) requests from this page's origin — set a CORS proxy in your profile, or run the app from an allowed origin. (${
          err instanceof Error ? err.message : String(err)
        })`,
        0,
        { retryable: true },
      );
    }

    if (res.status === 204) return undefined as T;

    const text = await res.text();
    let parsed: unknown = undefined;
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = text;
      }
    }

    if (!res.ok) {
      const err = extractError(parsed);
      throw new ConductorError(
        err.userMessage ??
          `Request failed with status ${res.status}${
            res.statusText ? " " + res.statusText : ""
          }`,
        res.status,
        { code: err.code, retryable: err.retryable },
      );
    }

    return parsed as T;
  }

  // ---- Identity -----------------------------------------------------------

  me(): Promise<Me> {
    return this.request<Me>("GET", "/me");
  }

  // ---- Projects -----------------------------------------------------------

  listProjects(query?: { limit?: number; offset?: number }) {
    return this.request<Paginated<Project>>("GET", "/projects", { query });
  }

  getProject(projectId: string) {
    return this.request<Project>(
      "GET",
      `/projects/${encodeURIComponent(projectId)}`,
    );
  }

  listProjectWorkspaces(
    projectId: string,
    query?: { limit?: number; offset?: number },
  ) {
    return this.request<Paginated<Workspace>>(
      "GET",
      `/projects/${encodeURIComponent(projectId)}/workspaces`,
      { query },
    );
  }

  // ---- Workspaces ---------------------------------------------------------

  createWorkspace(input: CreateWorkspaceInput) {
    return this.request<CreateWorkspaceResult>("POST", "/workspaces", {
      body: input,
    });
  }

  getWorkspace(workspaceId: string) {
    return this.request<Workspace>(
      "GET",
      `/workspaces/${encodeURIComponent(workspaceId)}`,
    );
  }

  getWorkspaceStatus(workspaceId: string) {
    return this.request<WorkspaceStatus>(
      "GET",
      `/workspaces/${encodeURIComponent(workspaceId)}/status`,
    );
  }

  renameWorkspace(workspaceId: string, name: string) {
    return this.request<unknown>(
      "POST",
      `/workspaces/${encodeURIComponent(workspaceId)}/rename`,
      { body: { name } },
    );
  }

  archiveWorkspace(workspaceId: string) {
    return this.request<unknown>(
      "POST",
      `/workspaces/${encodeURIComponent(workspaceId)}/archive`,
    );
  }

  sleepWorkspace(workspaceId: string) {
    return this.request<unknown>(
      "POST",
      `/workspaces/${encodeURIComponent(workspaceId)}/sleep`,
    );
  }

  listWorkspaceSessions(
    workspaceId: string,
    query?: { limit?: number; offset?: number },
  ) {
    return this.request<Paginated<Session>>(
      "GET",
      `/workspaces/${encodeURIComponent(workspaceId)}/sessions`,
      { query },
    );
  }

  // ---- Sessions -----------------------------------------------------------

  createSession(input: CreateSessionInput) {
    return this.request<Session>("POST", "/sessions", { body: input });
  }

  getSession(sessionId: string) {
    return this.request<Session>(
      "GET",
      `/sessions/${encodeURIComponent(sessionId)}`,
    );
  }

  renameSession(sessionId: string, name: string) {
    return this.request<unknown>(
      "POST",
      `/sessions/${encodeURIComponent(sessionId)}/rename`,
      { body: { name } },
    );
  }

  getSessionStatus(sessionId: string) {
    return this.request<SessionStatus>(
      "GET",
      `/sessions/${encodeURIComponent(sessionId)}/status`,
    );
  }

  cancelSession(sessionId: string) {
    return this.request<unknown>(
      "POST",
      `/sessions/${encodeURIComponent(sessionId)}/cancel`,
    );
  }

  // ---- Messages -----------------------------------------------------------

  listMessages(
    sessionId: string,
    query?: { limit?: number; offset?: number; after?: string },
  ) {
    return this.request<Paginated<Message>>(
      "GET",
      `/sessions/${encodeURIComponent(sessionId)}/messages`,
      { query },
    );
  }

  sendMessage(sessionId: string, message: string, messageId?: string) {
    return this.request<{ messageId: string; state: "queued" | "sent" }>(
      "POST",
      `/sessions/${encodeURIComponent(sessionId)}/messages`,
      { body: { message, messageId } },
    );
  }

  getMessage(messageId: string) {
    return this.request<Message>(
      "GET",
      `/messages/${encodeURIComponent(messageId)}`,
    );
  }
}

// Best-effort extraction of a StructuredError from an unknown response body.
function extractError(parsed: unknown): {
  userMessage?: string;
  code?: string;
  retryable?: boolean;
} {
  if (parsed && typeof parsed === "object") {
    const obj = parsed as Record<string, unknown>;
    const userMessage =
      typeof obj.userMessage === "string"
        ? obj.userMessage
        : typeof obj.message === "string"
          ? obj.message
          : typeof obj.error === "string"
            ? obj.error
            : undefined;
    return {
      userMessage,
      code: typeof obj.code === "string" ? obj.code : undefined,
      retryable: typeof obj.retryable === "boolean" ? obj.retryable : undefined,
    };
  }
  if (typeof parsed === "string" && parsed.trim()) {
    return { userMessage: parsed.trim() };
  }
  return {};
}
