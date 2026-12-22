"use client";

import { useEffect, useState } from "react";
import { getWeather } from "@/lib/apiClient";
import type { GetWeatherResponse } from "@/shared/weatherApi";

export type WeatherLoad =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; data: GetWeatherResponse }
  | { status: "failed" };

type Answer = {
  key: string;
  load: Exclude<WeatherLoad, { status: "loading" }>;
};

/**
 * Loads the forecast for one day. With `enabled` false (past day, too far ahead) nothing is
 * requested. A weather failure never breaks the page: `failed` lets the screen say "Weather
 * unavailable" and offer `retry`. A trip or day that is gone also counts as failed here.
 */
export function useWeather(
  token: string,
  date: string,
  enabled: boolean,
): WeatherLoad & { retry: () => void } {
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const key = `${token}#${date}#${attempt}`;

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    getWeather(token, date, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setAnswer({
          key,
          load: data ? { status: "ready", data } : { status: "failed" },
        });
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setAnswer({ key, load: { status: "failed" } });
      });
    return () => controller.abort();
  }, [token, date, enabled, key]);

  const load: WeatherLoad = !enabled
    ? { status: "idle" }
    : answer?.key === key
      ? answer.load
      : { status: "loading" };
  return { ...load, retry: () => setAttempt((n) => n + 1) };
}
