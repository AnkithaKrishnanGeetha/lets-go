"use client";

import { useState } from "react";
import { PlaceSearchBox } from "@/components/place-search-box";
import { planBTexts } from "@/components/trip-texts";
import type { PickedPlace } from "@/lib/tripForm/formState";
import type { LatLng } from "@/shared/common";

type Props = {
  destinationName: string;
  /** The device refused or timed out. */
  failed: boolean;
  /** Waiting for the device to answer. */
  locating: boolean;
  onUseMyLocation: () => void;
  onChoose: (location: LatLng) => void;
  onSkip: () => void;
};

/**
 * Where is the traveller (REQ-2.1)? The device is asked only when "Use my location" is tapped.
 * The sentence about who receives the location is always visible (decision 24).
 */
export function LocationStep({
  destinationName,
  failed,
  locating,
  onUseMyLocation,
  onChoose,
  onSkip,
}: Props) {
  const [typed, setTyped] = useState("");
  const [picked, setPicked] = useState<PickedPlace | null>(null);
  const [wantsPlace, setWantsPlace] = useState(false);
  const showPlaceBox = failed || wantsPlace;

  return (
    <div className="grid gap-4">
      <h3 className="text-lg font-bold text-white">
        {planBTexts.locationTitle}
      </h3>
      <p className="text-sm text-white/90">{planBTexts.locationDisclosure}</p>
      {failed ? (
        <p role="alert" className="text-sm font-semibold text-red-300">
          {planBTexts.locationFailed}
        </p>
      ) : null}
      <button
        type="button"
        onClick={onUseMyLocation}
        disabled={locating}
        aria-busy={locating}
        className="min-h-11 rounded-full bg-teal-700 px-6 font-semibold text-white hover:bg-teal-600 disabled:opacity-60"
      >
        {locating ? planBTexts.locating : planBTexts.useMyLocation}
      </button>
      {showPlaceBox ? (
        <PlaceSearchBox
          id="plan-b-place"
          label={planBTexts.placeLabel}
          value={typed}
          picked={picked}
          onType={(text) => {
            setTyped(text);
            setPicked(null);
          }}
          onPick={(place) => {
            setTyped(place.name);
            setPicked(place);
            onChoose(place.location);
          }}
        />
      ) : (
        <button
          type="button"
          onClick={() => setWantsPlace(true)}
          className="min-h-11 rounded-full border border-white/40 px-6 font-semibold text-white hover:bg-white/10"
        >
          {planBTexts.enterPlace}
        </button>
      )}
      <button
        type="button"
        onClick={onSkip}
        className="min-h-11 rounded-full px-6 font-medium text-white underline"
      >
        {planBTexts.skip(destinationName)}
      </button>
    </div>
  );
}
