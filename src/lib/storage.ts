import type { ScheduledMessage, UserProfile } from "../types";
import { detectTimeZone } from "./timezones";
import { defaultModelFor } from "./models";

// Browser-only persistence. Everything the app "remembers" about a user lives
// in localStorage: their API key, profile/timezone, and scheduled messages.
// (This app has no server; see the README for the trade-offs of this choice.)

const PROFILE_KEY = "conductor.console.profile.v1";
const SCHEDULES_KEY = "conductor.console.schedules.v1";

export function loadProfile(): UserProfile | null {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    if (!parsed || typeof parsed.apiKey !== "string" || !parsed.apiKey) {
      return null;
    }
    return normalizeProfile(parsed);
  } catch {
    return null;
  }
}

export function saveProfile(profile: UserProfile): void {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
}

export function clearProfile(): void {
  localStorage.removeItem(PROFILE_KEY);
}

export function makeDefaultProfile(apiKey: string): UserProfile {
  return {
    apiKey: apiKey.trim(),
    timeZone: detectTimeZone(),
    proxyPrefix: "",
    defaultAgent: "claude",
    defaultModel: defaultModelFor("claude"),
    defaultEffort: "medium",
  };
}

function normalizeProfile(p: Partial<UserProfile>): UserProfile {
  const base = makeDefaultProfile(p.apiKey as string);
  return {
    ...base,
    ...p,
    apiKey: (p.apiKey as string).trim(),
    timeZone: p.timeZone || base.timeZone,
    proxyPrefix: p.proxyPrefix ?? "",
    defaultAgent: p.defaultAgent ?? base.defaultAgent,
    defaultModel: p.defaultModel ?? base.defaultModel,
    defaultEffort: p.defaultEffort ?? base.defaultEffort,
  };
}

export function loadSchedules(): ScheduledMessage[] {
  try {
    const raw = localStorage.getItem(SCHEDULES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (s): s is ScheduledMessage =>
        s && typeof s.id === "string" && typeof s.fireAt === "number",
    );
  } catch {
    return [];
  }
}

export function saveSchedules(schedules: ScheduledMessage[]): void {
  localStorage.setItem(SCHEDULES_KEY, JSON.stringify(schedules));
}

// A stable-ish id without external deps.
export function makeId(prefix = "id"): string {
  const rnd =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2) + Date.now().toString(36);
  return `${prefix}_${rnd}`;
}
