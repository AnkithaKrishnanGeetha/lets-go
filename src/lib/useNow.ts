"use client";

import { useEffect, useState } from "react";
import { timeNow } from "@/lib/dayView";

/** The device time as "HH:MM". Checked every 15 s, so the minute never lags by more than that. */
export function useNow(): string {
  const [now, setNow] = useState(() => timeNow());
  useEffect(() => {
    const timer = setInterval(() => setNow(timeNow()), 15_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}
