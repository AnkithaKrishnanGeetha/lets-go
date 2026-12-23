"use client";

import { useState } from "react";
import type { DisruptionType } from "@/shared/common";
import { planBTexts } from "@/components/trip-texts";
import { MAX_TEXT_LENGTH, reasonProblem } from "@/lib/planB/requestBody";
import type { Activity } from "@/shared/activity";

type Props = {
  /** What the pop-up is "instead of" if nothing else is named (REQ-2.1). */
  nextUp: Activity | undefined;
  onChoose: (reason: { type: DisruptionType; text: string }) => void;
};

/** The reasons and the free-text box (REQ-2.1, 2.2). A reason starts Plan B at once. */
export function ReasonStep({ nextUp, onChoose }: Props) {
  const [text, setText] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  function choose(type: DisruptionType) {
    const problem = reasonProblem(type, text);
    setMessage(problem);
    if (!problem) onChoose({ type, text: text.trim() });
  }

  return (
    <div className="grid gap-4">
      <p className="text-sm font-medium">
        {nextUp
          ? planBTexts.nextUp(nextUp.name, nextUp.time)
          : planBTexts.nothingNext}
      </p>
      <div className="grid grid-cols-2 gap-2">
        {planBTexts.reasons.map((reason) => (
          <button
            key={reason.type}
            type="button"
            onClick={() => choose(reason.type)}
            className="min-h-11 rounded-full border border-teal-700 px-4 font-medium text-teal-900 hover:bg-teal-50"
          >
            {reason.label}
          </button>
        ))}
      </div>
      <div className="grid gap-1.5">
        <label htmlFor="plan-b-text" className="text-sm font-medium">
          {planBTexts.freeTextLabel}
        </label>
        <textarea
          id="plan-b-text"
          value={text}
          maxLength={MAX_TEXT_LENGTH}
          rows={3}
          placeholder={planBTexts.freeTextPlaceholder}
          onChange={(event) => {
            setText(event.target.value);
            setMessage(null);
          }}
          className="min-h-11 rounded-2xl border border-neutral-300 px-4 py-2 text-neutral-900"
        />
        <div className="flex justify-between text-xs text-neutral-600">
          <span role="alert" className="text-red-700">
            {message}
          </span>
          <span>
            {text.length}/{MAX_TEXT_LENGTH}
          </span>
        </div>
      </div>
      <button
        type="button"
        onClick={() => choose("free_text")}
        className="min-h-11 rounded-full bg-teal-700 px-6 font-medium text-white hover:bg-teal-800"
      >
        {planBTexts.find}
      </button>
    </div>
  );
}
