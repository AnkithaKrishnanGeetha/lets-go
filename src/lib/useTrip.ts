"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createLatestOnly } from "@/lib/latestOnly";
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
export function useTrip(ownerToken: string): TripLoad & {
  retry: () => void;
  reload: () => Promise<boolean>;
  show: (data: GetTripResponse) => void;
} {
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
  // Two choices in quick succession start two reloads: only the newest answer may be shown, or an
  // older plan could come back on screen (review of PR #36).
  const reloads = useRef(createLatestOnly());
  const reload = useCallback(async (): Promise<boolean> => {
    const seq = reloads.current.next();
    try {
      const data = await getTrip(ownerToken);
      if (!reloads.current.isCurrent(seq)) return true; // a newer reload takes over
      if (!data) return false;
      setAnswer({ key, load: { status: "ready", data } });
      return true;
    } catch {
      return !reloads.current.isCurrent(seq); // only the newest reload's failure counts
    }
  }, [ownerToken, key]);

  /**
   * Shows a trip that was already loaded elsewhere (Plan B's reload after the plan changed), so
   * the day view and Plan B show the same plan without a second request that could fail. It
   * counts as the newest answer: an older reload still on its way can't put an older plan back.
   */
  const show = useCallback(
    (data: GetTripResponse) => {
      reloads.current.next();
      setAnswer({ key, load: { status: "ready", data } });
    },
    [key],
  );

  const load: TripLoad =
    answer?.key === key ? answer.load : { status: "loading" };
  return { ...load, retry: () => setAttempt((n) => n + 1), reload, show };
}
