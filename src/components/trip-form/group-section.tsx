"use client";

import { useState } from "react";
import { Minus, Plus, X } from "lucide-react";
import { FormCard, pillControl } from "./form-card";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { stepAdults } from "@/lib/tripForm/adultsStepper";
import { readChildAge } from "@/lib/tripForm/childAgeInput";
import { formMessages } from "@/lib/tripForm/messages";
import type { SectionProps } from "./trip-form-parts";

type GroupSectionProps = SectionProps & {
  /** The Age box text lives in the screen so Save can see an age that was not added. */
  ageText: string;
  onAgeText: (text: string) => void;
  /** Shown at the Age box when Save was tapped with an age that was not added. */
  pendingAgeNotice: string | null;
};

const roundButton =
  "size-11 rounded-full border border-white/60 bg-white/70 text-neutral-900 hover:bg-white";

export function GroupSection({
  state,
  dispatch,
  errors,
  disabled,
  ageText,
  onAgeText,
  pendingAgeNotice,
}: GroupSectionProps) {
  const [ageError, setAgeError] = useState<string | null>(null);

  function addChild() {
    const age = readChildAge(ageText);
    if (age === null) {
      setAgeError(formMessages.childAge);
      return;
    }
    dispatch({ type: "addChildWithAge", age });
    onAgeText("");
    setAgeError(null);
  }

  const adultsErrorId = "adults-error";
  return (
    <FormCard>
      <div className="flex flex-col gap-1.5">
        <span id="adults-label" className="text-sm font-medium">
          Adults
        </span>
        <div
          role="group"
          aria-labelledby="adults-label"
          aria-describedby={errors.adults ? adultsErrorId : undefined}
          className="flex items-center gap-3"
        >
          <Button
            type="button"
            variant="ghost"
            aria-label="Fewer adults"
            disabled={disabled}
            onClick={() =>
              dispatch({
                type: "setAdults",
                value: stepAdults(state.adults, -1),
              })
            }
            className={roundButton}
          >
            <Minus aria-hidden />
          </Button>
          <span
            aria-live="polite"
            className="w-8 text-center text-lg font-semibold"
          >
            {state.adults === "" ? "–" : state.adults}
            {state.adults === "" ? null : (
              <span className="sr-only">
                {state.adults === "1" ? " adult" : " adults"}
              </span>
            )}
          </span>
          <Button
            type="button"
            variant="ghost"
            aria-label="More adults"
            aria-invalid={Boolean(errors.adults)}
            disabled={disabled}
            onClick={() =>
              dispatch({
                type: "setAdults",
                value: stepAdults(state.adults, 1),
              })
            }
            className={roundButton}
          >
            <Plus aria-hidden />
          </Button>
        </div>
        {errors.adults ? (
          <p
            id={adultsErrorId}
            role="alert"
            className="text-sm font-medium text-red-700"
          >
            {errors.adults}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-2">
        <FormField
          id="childAge"
          label="Children's ages"
          hint="Add each child's age, from 0 to 17."
          error={ageError ?? pendingAgeNotice}
        >
          {(control) => (
            <div className="flex gap-2">
              <Input
                {...control}
                inputMode="numeric"
                placeholder="Age"
                value={ageText}
                disabled={disabled}
                onChange={(e) => {
                  onAgeText(e.target.value);
                  setAgeError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addChild();
                  }
                }}
                className={pillControl}
              />
              <Button
                type="button"
                variant="ghost"
                disabled={disabled}
                onClick={addChild}
                className="min-h-11 rounded-full border border-white/60 bg-white/70 px-5 font-semibold text-neutral-900 hover:bg-white"
              >
                Add child
              </Button>
            </div>
          )}
        </FormField>
        {state.childAges.length > 0 ? (
          <ul className="flex flex-wrap gap-2" aria-label="Children added">
            {state.childAges.map((age, index) => {
              const error = errors[`childAges.${index}`];
              return (
                <li key={index} className="flex flex-col">
                  <span
                    className={`inline-flex min-h-11 items-center gap-1 rounded-full border pl-4 pr-1 text-sm font-medium ${error ? "border-red-600 bg-red-50" : "border-white/60 bg-white/70"}`}
                  >
                    {age} {age === "1" ? "year" : "years"}
                    <button
                      type="button"
                      aria-label={`Remove child aged ${age}`}
                      disabled={disabled}
                      onClick={() => dispatch({ type: "removeChild", index })}
                      className="inline-flex size-11 items-center justify-center rounded-full hover:bg-black/10"
                    >
                      <X aria-hidden className="size-4" />
                    </button>
                  </span>
                  {error ? (
                    <span
                      role="alert"
                      className="text-sm font-medium text-red-700"
                    >
                      {error}
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
    </FormCard>
  );
}
