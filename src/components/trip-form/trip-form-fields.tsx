import { ActivitiesSection } from "./activities-section";
import { DatesSection } from "./dates-section";
import { DeletionSection } from "./deletion-section";
import { DestinationSection } from "./destination-section";
import { GroupSection } from "./group-section";
import { TransportSection } from "./transport-section";
import type { SectionProps } from "./trip-form-parts";

type Props = SectionProps & {
  ageText: string;
  onAgeText: (text: string) => void;
  pendingAgeNotice: string | null;
  /** Create trip only: the automatic-deletion checkbox. Edit trip leaves it to Settings (REQ-1.6). */
  withDeletion: boolean;
};

/**
 * The fields of the trip form, shared by Create trip (REQ-1.4) and Edit trip (REQ-1.6): one form
 * and one set of rules. With `edit` the sections apply the past-days rule.
 */
export function TripFormFields({
  ageText,
  onAgeText,
  pendingAgeNotice,
  withDeletion,
  ...section
}: Props) {
  return (
    <>
      <DestinationSection {...section} />
      <DatesSection {...section} />
      <GroupSection
        {...section}
        ageText={ageText}
        onAgeText={onAgeText}
        pendingAgeNotice={pendingAgeNotice}
      />
      <TransportSection {...section} />
      <ActivitiesSection {...section} />
      {withDeletion ? <DeletionSection {...section} /> : null}
    </>
  );
}
