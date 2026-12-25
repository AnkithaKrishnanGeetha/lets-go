import "server-only";

/** How long a database check may take before it counts as unavailable (REQ-5.1, REQ-5.2). */
export const DATABASE_TIMEOUT_MS = 5_000;

/**
 * Rejects with a TimeoutError after `ms`, unless the work finishes first. The work itself is not
 * cancelled (backlog B-43): this only stops the caller from waiting.
 */
export function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new DOMException("database timeout", "TimeoutError")),
      ms,
    );
  });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
}
