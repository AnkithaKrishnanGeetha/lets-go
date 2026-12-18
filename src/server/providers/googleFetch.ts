import "server-only";
import { ProviderError } from "./providerError";

/** Longest we wait for Google, so one hung call can't use up the 60 s goal (REQ-2.3). */
export const GOOGLE_TIMEOUT_MS = 8000;

/** Reads Google's JSON answer. A timeout while reading, or text that isn't JSON, becomes a ProviderError. */
export async function readGoogleJson(
  response: Response,
  badResponseCode: string,
): Promise<unknown> {
  try {
    return await response.json();
  } catch (error) {
    const name = (error as { name?: unknown } | null)?.name;
    if (name === "TimeoutError" || name === "AbortError") {
      throw new ProviderError(
        "google_timeout",
        "Google did not answer in time",
      );
    }
    throw new ProviderError(
      badResponseCode,
      "Google returned an answer that is not valid JSON",
    );
  }
}

/** `fetch` with a timeout. A timeout becomes a clear ProviderError ("Something went wrong. Try again"). */
export async function fetchGoogle(
  url: string,
  init: RequestInit,
): Promise<Response> {
  try {
    return await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS),
    });
  } catch (error) {
    const name = (error as { name?: unknown } | null)?.name;
    if (name === "TimeoutError" || name === "AbortError") {
      throw new ProviderError(
        "google_timeout",
        "Google did not answer in time",
      );
    }
    throw error;
  }
}
