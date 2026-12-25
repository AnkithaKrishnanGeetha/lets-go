import "server-only";
import { pingDatabase } from "@/server/db/healthQueries";
import { log } from "@/server/logging/log";
import { errorCodeOf, traced } from "@/server/logging/traced";
import type { HealthResponse } from "@/shared/healthApi";

/** How long the database may take before the app counts as unavailable (REQ-5.1). */
export const DATABASE_TIMEOUT_MS = 5_000;

/** Rejects after `ms` with a TimeoutError, unless the work finishes first. */
function withTimeout(work: Promise<void>, ms: number): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new DOMException("database timeout", "TimeoutError")),
      ms,
    );
  });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
}

/**
 * Does the app's database answer within 5 seconds? Never throws: a failure becomes
 * "unavailable", and only a short error code (never the message, URL or password) goes to the log.
 * A query that hangs (for example a paused Supabase project) keeps running in the driver;
 * the answer still comes after 5 seconds.
 */
export const checkHealth = traced(
  "server/health/checkHealth.ts",
  "checkHealth",
  async (): Promise<HealthResponse> => {
    try {
      await withTimeout(pingDatabase(), DATABASE_TIMEOUT_MS);
      return { status: "ok", database: "ok" };
    } catch (error) {
      log("error", "health_check_failed", { errorCode: errorCodeOf(error) });
      return { status: "unavailable", database: "failed" };
    }
  },
);
