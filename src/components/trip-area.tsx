"use client";

import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Toast } from "@/components/toast";
import { TripNotFound } from "@/components/trip-not-found";
import { TripProvider } from "@/components/trip-context";
import { TripTabBar } from "@/components/trip-tab-bar";
import { tripTexts } from "@/components/trip-texts";
import { todayIso } from "@/lib/tripForm/pastDates";
import { showsTabBar } from "@/lib/tripTabs";
import { useToast } from "@/lib/useToast";
import { useTrip } from "@/lib/useTrip";

/**
 * Everything under /trips/[token]: loads the trip once, shows loading, not-found and error states,
 * and wraps the pages in the tab bar (not on the Edit trip screen, REQ-1.7). The owner link is the only link for now (role "owner");
 * the share link task passes "share".
 */
export function TripArea({
  token,
  children,
}: {
  token: string;
  children: ReactNode;
}) {
  const trip = useTrip(token);
  const pathname = usePathname();
  const { message, show } = useToast();
  // Device-local date, read once per visit (limitation: follow-up F20).
  const [today] = useState(() => todayIso());

  return (
    <div className="relative flex flex-1 flex-col overflow-x-clip bg-[#07111f] text-white">
      {trip.status === "ready" ? (
        <>
          {showsTabBar(pathname, token) ? (
            <TripTabBar
              role="owner"
              token={token}
              startDate={trip.data.trip.startDate}
              endDate={trip.data.trip.endDate}
              today={today}
              pathname={pathname}
            />
          ) : null}
          <TripProvider
            value={{
              token,
              role: "owner",
              data: trip.data,
              today,
              refreshTrip: trip.reload,
              showTrip: trip.show,
              showToast: show,
            }}
          >
            {children}
          </TripProvider>
          <Toast message={message} />
        </>
      ) : (
        <main className="mx-auto w-full max-w-2xl px-5 py-8">
          {trip.status === "loading" ? (
            <p role="status">{tripTexts.loading}</p>
          ) : trip.status === "not_found" ? (
            <TripNotFound />
          ) : (
            <section className="flex flex-col items-start gap-4">
              <p role="alert">{trip.message}</p>
              <Button
                type="button"
                onClick={trip.retry}
                className="min-h-11 rounded-full bg-teal-700 px-6 text-white hover:bg-teal-600"
              >
                {tripTexts.retry}
              </Button>
            </section>
          )}
        </main>
      )}
    </div>
  );
}
