import "server-only";
import { ProviderError } from "./providerError";

/** `fetch` with a timeout. A timeout becomes a ProviderError with the given code. */
export async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  timeoutCode: string,
): Promise<Response> {
  try {
    return await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    const name = (error as { name?: unknown } | null)?.name;
    if (name === "TimeoutError" || name === "AbortError") {
      throw new ProviderError(
        timeoutCode,
        "The provider did not answer in time",
      );
    }
    throw error;
  }
}
