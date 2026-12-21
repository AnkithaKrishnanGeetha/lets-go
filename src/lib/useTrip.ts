"use client";

import { useEffect, useState } from "react";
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
 * `retry` asks again after an error. An answer only counts while it belongs to the current token.
 */
export function useTrip(ownerToken: string): TripLoad & { retry: () => void } {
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

  const load: TripLoad =
    answer?.key === key ? answer.load : { status: "loading" };
  return { ...load, retry: () => setAttempt((n) => n + 1) };
}
