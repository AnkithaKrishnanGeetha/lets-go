import { FormCard } from "./form-card";
import { PlaceSearchBox } from "@/components/place-search-box";
import type { SectionProps } from "./trip-form-parts";

export function DestinationSection({
  state,
  dispatch,
  errors,
  disabled,
}: SectionProps) {
  return (
    <FormCard>
      <PlaceSearchBox
        id="destination"
        label="Destination"
        value={state.destinationText}
        picked={state.destination}
        onType={(text) => dispatch({ type: "typeDestination", text })}
        onPick={(place) => dispatch({ type: "pickDestination", place })}
        error={errors.destination}
        disabled={disabled}
      />
    </FormCard>
  );
}
