"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { TripRole } from "@/lib/tripTabs";
import type { GetTripResponse } from "@/shared/tripApi";

type TripContextValue = {
  token: string;
  role: TripRole;
  data: GetTripResponse;
  /** The device's local date (YYYY-MM-DD), read once per visit (limitation: follow-up F20). */
  today: string;
  /**
   * Loads the trip again quietly (after a Plan B was accepted); the pages update in place.
   * Resolves to false when the trip could not be loaded (what is on screen stays).
   */
  refreshTrip: () => Promise<boolean>;
  /** Shows a trip that was already loaded (Plan B's reload), without asking the server again. */
  showTrip: (data: GetTripResponse) => void;
  /** Shows a short message at the bottom of the screen (about 4 seconds, no button). */
  showToast: (text: string) => void;
};

const TripContext = createContext<TripContextValue | null>(null);

/** Gives the pages under /trips/[token] the trip the layout already loaded. */
export function TripProvider({
  value,
  children,
}: {
  value: TripContextValue;
  children: ReactNode;
}) {
  return <TripContext.Provider value={value}>{children}</TripContext.Provider>;
}

export function useTripData(): TripContextValue {
  const value = useContext(TripContext);
  if (!value) throw new Error("useTripData must be used inside TripProvider");
  return value;
}
