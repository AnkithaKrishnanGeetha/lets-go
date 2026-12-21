import { FormCard } from "./form-card";
import { Checkbox } from "@/components/ui/checkbox";
import type { SectionProps } from "./trip-form-parts";

/** REQ-4.4: automatic deletion 30 days after the trip ends, off unless ticked. */
export function DeletionSection({ state, dispatch, disabled }: SectionProps) {
  return (
    <FormCard>
      <div className="flex items-center gap-3">
        <Checkbox
          id="autoDelete"
          checked={state.autoDeleteAfterTrip}
          disabled={disabled}
          onCheckedChange={(checked) =>
            dispatch({ type: "setAutoDelete", value: checked === true })
          }
          className="size-6 border-neutral-500 bg-white/70 after:-inset-y-2.5"
        />
        <label
          htmlFor="autoDelete"
          className="min-h-11 flex-1 cursor-pointer py-2.5 text-sm leading-6"
        >
          Delete my trip data automatically 30 days after my trip ends
        </label>
      </div>
    </FormCard>
  );
}
