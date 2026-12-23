"use client";

import { useCallback, useEffect, useState } from "react";
import { getTrip } from "@/lib/apiClient";
import type { GetTripResponse } from "@/shared/tripApi";

export type TripLoad =
  | { status: "loading" }
  | { status: "ready"; data: GetTripResponse }
  | { status: "not_found" }
  | { status: "error"; message: string };

type Answer = { key: string; load: Exclude<TripLoad, { status: "loading" }> };

/**
 * Loads the trip for an owner token. Glue only: the API call and its errors are in apiClient.
 * `retry` asks again after an error; `reload` refreshes quietly. An answer only counts while it belongs to the current token.
 */
export function useTrip(
  ownerToken: string,
): TripLoad & { retry: () => void; reload: () => Promise<boolean> } {
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const key = `${ownerToken}#${attempt}`;

  useEffect(() => {
    const controller = new AbortController();
    getTrip(ownerToken, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setAnswer({
          key,
          load: data ? { status: "ready", data } : { status: "not_found" },
        });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setAnswer({
          key,
          load: {
            status: "error",
            message:
              error instanceof Error
                ? error.message
                : "Something went wrong. Please try again.",
          },
        });
      });
    return () => controller.abort();
  }, [ownerToken, key]);

  /**
   * Asks for the trip again without going back to "Loading…" (the pages stay as they are until the
   * new data arrives). Used after a Plan B was accepted. Resolves to false when it failed: what
   * is on screen stays, and the caller says so (the accept itself already succeeded).
   */
  const reload = useCallback(async (): Promise<boolean> => {
    try {
      const data = await getTrip(ownerToken);
      if (!data) return false;
      setAnswer({ key, load: { status: "ready", data } });
      return true;
    } catch {
      return false;
    }
  }, [ownerToken, key]);

  const load: TripLoad =
    answer?.key === key ? answer.load : { status: "loading" };
  return { ...load, retry: () => setAttempt((n) => n + 1), reload };
}
