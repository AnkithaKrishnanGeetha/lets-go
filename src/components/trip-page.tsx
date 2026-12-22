"use client";

import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";
import { TripSavedDialog } from "@/components/trip-saved-dialog";
import { TripScenery } from "@/components/trip-scenery";
import { useTripData } from "@/components/trip-context";
import { TripView } from "@/components/trip-view";
import { ownerTripLink, ownerTripPath } from "@/lib/tripLinks";

const noop = () => () => {};

/**
 * The Trip tab (REQ-1.5). The layout has already loaded the trip; this opens "Trip saved"
 * when the URL has ?saved=1.
 */
export function TripPage({ saved }: { saved: boolean }) {
  const router = useRouter();
  const { token, role, data, today } = useTripData();
  // The origin only exists in the browser; on the server it is empty.
  const origin = useSyncExternalStore(
    noop,
    () => window.location.origin,
    () => "",
  );

  return (
    <>
      <TripScenery src="/images/scenery-trip.jpg" />
      <main className="relative mx-auto w-full max-w-2xl px-5 py-8">
        <TripView data={data} token={token} role={role} today={today} />
      </main>
      <TripSavedDialog
        open={saved}
        link={ownerTripLink(origin, token)}
        // replace, not push: Back must not bring the dialog back
        onClose={() => router.replace(ownerTripPath(token))}
      />
    </>
  );
}
