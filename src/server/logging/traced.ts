import "server-only";
import { log } from "./log";

/**
 * A short, content-free name for an error: its `code` if it has one; else the `code` of
 * the error inside it (`cause`: Drizzle wraps every failed query, so a TLS certificate
 * failure such as SELF_SIGNED_CERT_IN_CHAIN or a Postgres SQLSTATE sits there); else its
 * class name. log() still replaces anything that is not a known code with invalid_code.
 */
export function errorCodeOf(error: unknown): string {
  if (typeof error === "object" && error !== null) {
    const code = codeOf(error);
    if (code) return code;
    const causeCode = codeOf((error as { cause?: unknown }).cause);
    if (causeCode) return causeCode;
    const name = (error as { name?: unknown }).name;
    if (typeof name === "string" && name) return name;
  }
  return "unknown_error";
}

function codeOf(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" && code ? code : undefined;
}

/**
 * Wraps a function so the log shows when it is entered and left.
 * If it fails, the log names the file and function (at error level) and the error is rethrown unchanged.
 * Arguments and results are never logged, only names and timings.
 */
export function traced<Args extends unknown[], Result>(
  file: string,
  functionName: string,
  work: (...args: Args) => Result | Promise<Result>,
): (...args: Args) => Promise<Result> {
  return async (...args: Args) => {
    const base = {
      file,
      function: functionName,
    };
    const started = Date.now();
    log("debug", "enter", { ...base, phase: "enter" });
    try {
      const result = await work(...args);
      log("debug", "exit", {
        ...base,
        phase: "exit",
        ok: true,
        durationMs: Date.now() - started,
      });
      return result;
    } catch (error) {
      log("error", "exit", {
        ...base,
        phase: "exit",
        ok: false,
        errorCode: errorCodeOf(error),
        durationMs: Date.now() - started,
      });
      throw error;
    }
  };
}
