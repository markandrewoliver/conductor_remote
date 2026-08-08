// Timezone helpers. We default to the browser's detected IANA zone, falling
// back to US Eastern ("America/New_York") when detection fails.

export const FALLBACK_TIME_ZONE = "America/New_York";

export function detectTimeZone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && isValidTimeZone(tz)) return tz;
  } catch {
    /* ignore */
  }
  return FALLBACK_TIME_ZONE;
}

export function isValidTimeZone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

// The full IANA list if the runtime supports it; otherwise a curated fallback
// covering the common zones.
export function listTimeZones(): string[] {
  const anyIntl = Intl as unknown as {
    supportedValuesOf?: (key: string) => string[];
  };
  if (typeof anyIntl.supportedValuesOf === "function") {
    try {
      return anyIntl.supportedValuesOf("timeZone");
    } catch {
      /* fall through */
    }
  }
  return COMMON_TIME_ZONES;
}

const COMMON_TIME_ZONES = [
  "Pacific/Honolulu",
  "America/Anchorage",
  "America/Los_Angeles",
  "America/Denver",
  "America/Phoenix",
  "America/Chicago",
  "America/New_York",
  "America/Sao_Paulo",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Madrid",
  "Europe/Moscow",
  "Africa/Johannesburg",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Bangkok",
  "Asia/Shanghai",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
  "Pacific/Auckland",
  "UTC",
];

// The current UTC offset for a zone, formatted like "UTC-04:00".
export function offsetLabel(tz: string, at: Date = new Date()): string {
  try {
    const fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      timeZoneName: "shortOffset",
    });
    const part = fmt
      .formatToParts(at)
      .find((p) => p.type === "timeZoneName");
    if (part) return part.value.replace("GMT", "UTC");
  } catch {
    /* ignore */
  }
  return "";
}

// Format an epoch-millis instant in a given zone for display.
export function formatInstant(ms: number, tz: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleString();
  }
}

// Convert a wall-clock local datetime (as produced by <input type="datetime-local">,
// e.g. "2026-08-08T14:30") interpreted in `tz` into epoch millis (UTC).
//
// datetime-local has no zone, so "2:30pm" must be pinned to the user's chosen
// zone rather than the browser's. We find the UTC instant whose representation
// in `tz` equals the requested wall-clock time by correcting for that zone's
// offset at the candidate instant.
export function wallClockToEpoch(local: string, tz: string): number | null {
  const m = local.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/,
  );
  if (!m) return null;
  const [, y, mo, d, h, mi, s] = m;
  const asUTC = Date.UTC(
    Number(y),
    Number(mo) - 1,
    Number(d),
    Number(h),
    Number(mi),
    s ? Number(s) : 0,
  );
  // Offset (in minutes) of tz at this instant.
  const offset = tzOffsetMinutes(asUTC, tz);
  return asUTC - offset * 60_000;
}

// Offset in minutes (east of UTC positive) for a zone at a given UTC instant.
function tzOffsetMinutes(utcMs: number, tz: string): number {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const parts = dtf.formatToParts(new Date(utcMs));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asIfUTC = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour"),
    get("minute"),
    get("second"),
  );
  return Math.round((asIfUTC - utcMs) / 60_000);
}

// Produce a datetime-local string for "now + minutes" rendered in `tz`, suitable
// as a default value / min for <input type="datetime-local">.
export function nowLocalInputValue(tz: string, addMinutes = 0): string {
  const target = Date.now() + addMinutes * 60_000;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(new Date(target));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get(
    "minute",
  )}`;
}
