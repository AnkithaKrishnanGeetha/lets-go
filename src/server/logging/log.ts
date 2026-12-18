import "server-only";
import { currentRequestId } from "./requestContext";

export type LogLevel = "debug" | "info" | "warn" | "error";

const LEVEL_ORDER: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

/**
 * Only these fields can reach the log (CLAUDE.md §5.6, §7.7, §8.7).
 * Anything else is dropped: API keys, coordinates, place names, free text, trip content.
 */
const ALLOWED_FIELDS = [
  "requestId",
  "file",
  "function",
  "phase",
  "provider",
  "operation",
  "durationMs",
  "status",
  "ok",
  "errorCode",
  "count",
  "countIn",
  "countOut",
  "matrixCalls",
  "cacheHit",
  "transport",
  "disruption",
] as const;

export type LogFields = Partial<
  Record<(typeof ALLOWED_FIELDS)[number], string | number | boolean>
>;

function minimumLevel(): LogLevel {
  const value = process.env.LOG_LEVEL;
  return value === "debug" ||
    value === "info" ||
    value === "warn" ||
    value === "error"
    ? value
    : "info";
}

const MAX_TEXT_LENGTH = 64;
// Only codes we know: our own provider codes, Node error numbers (ECONNRESET) and standard error class names.
const SAFE_ERROR_CODE =
  /^((google|weather)_[a-z0-9_]{1,56}|E[A-Z0-9]{2,20}|(Error|TypeError|RangeError|SyntaxError|ReferenceError|ZodError|ProviderError|TimeoutError|AbortError)|unknown_error)$/;

/** Text values are cut short, and an error code must look like a code, so content can't slip in. */
function cleanValue(key: string, value: string | number | boolean) {
  if (typeof value !== "string") return value;
  if (key === "errorCode") {
    return SAFE_ERROR_CODE.test(value) ? value : "invalid_code";
  }
  return value.slice(0, MAX_TEXT_LENGTH);
}

/** Writes ONE JSON line to stdout/stderr. Vercel keeps these in its runtime logs. */
export function log(level: LogLevel, event: string, fields: LogFields = {}) {
  if (LEVEL_ORDER[level] < LEVEL_ORDER[minimumLevel()]) return;

  const safe: Record<string, string | number | boolean> = {};
  const withRequest: LogFields = { requestId: currentRequestId(), ...fields };
  for (const key of ALLOWED_FIELDS) {
    const value = (withRequest as Record<string, unknown>)[key];
    if (
      typeof value === "string" ||
      typeof value === "number" ||
      typeof value === "boolean"
    ) {
      safe[key] = cleanValue(key, value);
    }
  }
  const line = JSON.stringify({
    time: new Date().toISOString(),
    level,
    event,
    ...safe,
  });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}
