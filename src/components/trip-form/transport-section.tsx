import { FormCard } from "./form-card";
import { TRANSPORT_OPTIONS } from "@/lib/transportLabels";
import type { SectionProps } from "./trip-form-parts";

/** Two radio buttons shown as pills (a native radio group: arrow keys and screen readers work). */
export function TransportSection({ state, dispatch, disabled }: SectionProps) {
  return (
    <FormCard>
      <fieldset className="flex flex-col gap-2" disabled={disabled}>
        <legend className="mb-1 text-sm font-medium">
          How do you get around?
        </legend>
        <div className="flex flex-wrap gap-2">
          {TRANSPORT_OPTIONS.map((option) => (
            <label
              key={option.value}
              className="relative inline-flex min-h-11 cursor-pointer items-center rounded-full border border-white/60 bg-white/70 px-4 text-sm font-medium has-checked:border-neutral-900 has-checked:bg-neutral-900 has-checked:text-white has-focus-visible:ring-2 has-focus-visible:ring-teal-600 has-focus-visible:ring-offset-2 has-disabled:opacity-60"
            >
              <input
                type="radio"
                name="transport"
                value={option.value}
                checked={state.transport === option.value}
                onChange={() =>
                  dispatch({ type: "setTransport", value: option.value })
                }
                className="absolute inset-0 cursor-pointer opacity-0"
              />
              {option.label}
            </label>
          ))}
        </div>
      </fieldset>
    </FormCard>
  );
}
