import "server-only";
import { log } from "./log";

/** A short, content-free name for an error: its `code` if it has one, else its class name. */
export function errorCodeOf(error: unknown): string {
  if (typeof error === "object" && error !== null) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === "string" && code) return code;
    const name = (error as { name?: unknown }).name;
    if (typeof name === "string" && name) return name;
  }
  return "unknown_error";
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
