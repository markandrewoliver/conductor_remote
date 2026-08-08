import { ConductorError } from "../api/conductor";

export function errText(err: unknown): string {
  if (err instanceof ConductorError) return err.message;
  return err instanceof Error ? err.message : String(err);
}
