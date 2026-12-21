"use client";

import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { TripSavedDialog } from "@/components/trip-saved-dialog";
import { tripTexts } from "@/components/trip-texts";
import { TripNotFound } from "@/components/trip-not-found";
import { TripView } from "@/components/trip-view";
import { ownerTripLink, ownerTripPath } from "@/lib/tripLinks";
import { useTrip } from "@/lib/useTrip";

const noop = () => () => {};

/** The owner's trip page (REQ-4.1): loads the trip; opens "Trip saved" when the URL has ?saved=1. */
export function TripPage({ token, saved }: { token: string; saved: boolean }) {
  const router = useRouter();
  const trip = useTrip(token);
  // The origin only exists in the browser; on the server it is empty.
  const origin = useSyncExternalStore(
    noop,
    () => window.location.origin,
    () => "",
  );

  return (
    <div className="relative flex flex-1 flex-col bg-[#07111f] text-white">
      <main className="mx-auto w-full max-w-2xl px-5 py-8">
        {trip.status === "loading" ? (
          <p role="status">{tripTexts.loading}</p>
        ) : trip.status === "not_found" ? (
          <TripNotFound />
        ) : trip.status === "error" ? (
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
        ) : (
          <TripView data={trip.data} />
        )}
      </main>
      <TripSavedDialog
        open={saved && trip.status === "ready"}
        link={ownerTripLink(origin, token)}
        // replace, not push: Back must not bring the dialog back
        onClose={() => router.replace(ownerTripPath(token))}
      />
    </div>
  );
}
