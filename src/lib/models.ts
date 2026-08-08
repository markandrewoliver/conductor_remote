import type { Agent, Effort } from "../types";

// Agent + model ids as enumerated by the Conductor OpenAPI v0 contract.
// Models must match the chosen agent or workspace/session creation fails with
// a 400. These lists are a snapshot of the beta contract; the profile lets the
// user type any id if Conductor adds new ones.

export const AGENTS: Agent[] = ["claude", "codex", "cursor", "acp"];

export const AGENT_LABELS: Record<Agent, string> = {
  claude: "Claude Code",
  codex: "Codex",
  cursor: "Cursor",
  acp: "ACP",
};

export const MODELS_BY_AGENT: Record<Agent, string[]> = {
  claude: [
    "opus",
    "opus-1m",
    "opus-5-1m",
    "opus-4-8",
    "opus-4-8-1m",
    "opus-4-7",
    "opus-4-7-1m",
    "opus-4-6-1m",
    "sonnet",
    "sonnet-5-1m",
    "sonnet-4-6-1m",
    "haiku",
    "fable-5",
  ],
  codex: [
    "gpt-5.5",
    "gpt-5.4",
    "gpt-5.6-sol",
    "gpt-5.6-terra",
    "gpt-5.6-luna",
    "gpt-5.3-codex",
    "gpt-5.3-codex-spark",
    "gpt-5.2-codex",
  ],
  cursor: ["auto", "composer-2.5", "grok-4.5"],
  acp: ["auto"],
};

export const EFFORTS: Effort[] = [
  "none",
  "low",
  "medium",
  "high",
  "xhigh",
  "max",
  "ultra",
];

export function defaultModelFor(agent: Agent): string {
  return MODELS_BY_AGENT[agent]?.[0] ?? "auto";
}
