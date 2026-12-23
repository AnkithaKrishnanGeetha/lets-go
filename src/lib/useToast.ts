"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** How long a toast stays (REQ-2.6: "a few seconds"). */
export const TOAST_MS = 4000;

/** One short message at a time; a new one replaces the old one and restarts the timer. */
export function useToast() {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((text: string) => {
    if (timer.current) clearTimeout(timer.current);
    setMessage(text);
    timer.current = setTimeout(() => setMessage(null), TOAST_MS);
  }, []);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return { message, show };
}
