import { FormCard, pillControl } from "./form-card";
import { FormField } from "@/components/form-field";
import { Input } from "@/components/ui/input";
import {
  pastDatesWarning,
  startsInThePast,
  startsTooFarInThePast,
  todayIso,
} from "@/lib/tripForm/pastDates";
import type { SectionProps } from "./trip-form-parts";

export function DatesSection({
  state,
  dispatch,
  errors,
  disabled,
}: SectionProps) {
  return (
    <FormCard>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="startDate" label="Start date" error={errors.startDate}>
          {(control) => (
            <Input
              {...control}
              type="date"
              value={state.startDate}
              disabled={disabled}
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
              disabled={disabled}
              onChange={(e) =>
                dispatch({ type: "setEndDate", value: e.target.value })
              }
              className={pillControl}
            />
          )}
        </FormField>
        {startsInThePast(state.startDate, todayIso()) &&
        !startsTooFarInThePast(state.startDate, todayIso()) ? (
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
