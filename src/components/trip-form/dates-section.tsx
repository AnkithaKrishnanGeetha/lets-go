import { FormCard, pillControl } from "./form-card";
import { FormField } from "@/components/form-field";
import { Input } from "@/components/ui/input";
import {
  pastDatesWarning,
  startsInThePast,
  startsTooFarInThePast,
  todayIso,
} from "@/lib/tripForm/pastDates";
import { hasStarted } from "@/lib/tripForm/editRules";
import type { SectionProps } from "./trip-form-parts";

export function DatesSection({
  state,
  dispatch,
  errors,
  disabled,
  edit,
}: SectionProps) {
  // Edit trip (REQ-1.6): the start date is locked once the trip has started; neither date can be
  // set before today. The past-dates warning is for Create only (a running trip starts in the past).
  const startLocked = edit ? hasStarted(edit.stored, edit.today) : false;
  const showPastWarning =
    !edit &&
    startsInThePast(state.startDate, todayIso()) &&
    !startsTooFarInThePast(state.startDate, todayIso());
  return (
    <FormCard>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="startDate"
          label="Start date"
          hint={
            startLocked
              ? "Can't be changed once the trip has started."
              : undefined
          }
          error={errors.startDate}
        >
          {(control) => (
            <Input
              {...control}
              type="date"
              value={state.startDate}
              min={edit && !startLocked ? edit.today : undefined}
              disabled={disabled || startLocked}
              onChange={(e) =>
                dispatch({ type: "setStartDate", value: e.target.value })
              }
              className={pillControl}
            />
          )}
        </FormField>
        <FormField
          id="endDate"
          label="End date"
          hint="Up to 14 days."
          error={errors.endDate}
        >
          {(control) => (
            <Input
              {...control}
              type="date"
              value={state.endDate}
              min={edit?.today}
              disabled={disabled}
              onChange={(e) =>
                dispatch({ type: "setEndDate", value: e.target.value })
              }
              className={pillControl}
            />
          )}
        </FormField>
        {showPastWarning ? (
          <p
            role="status"
            className="text-sm font-medium text-amber-800 sm:col-span-2"
          >
            {pastDatesWarning}
          </p>
        ) : null}
      </div>
    </FormCard>
  );
}
