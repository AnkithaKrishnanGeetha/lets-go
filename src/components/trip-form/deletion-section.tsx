import { FormCard } from "./form-card";
import { Checkbox } from "@/components/ui/checkbox";
import type { SectionProps } from "./trip-form-parts";

/** REQ-4.4: automatic deletion 30 days after the trip ends, off unless ticked. */
export function DeletionSection({ state, dispatch, disabled }: SectionProps) {
  return (
    <FormCard>
      <div className="flex items-start gap-3">
        <Checkbox
          id="autoDelete"
          checked={state.autoDeleteAfterTrip}
          disabled={disabled}
          onCheckedChange={(checked) =>
            dispatch({ type: "setAutoDelete", value: checked === true })
          }
          className="mt-0.5 size-6 border-neutral-500 bg-white/70"
        />
        <label htmlFor="autoDelete" className="text-sm leading-6">
          Delete my trip data automatically 30 days after my trip ends
        </label>
      </div>
    </FormCard>
  );
}
