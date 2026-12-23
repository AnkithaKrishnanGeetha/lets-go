"use client";

import { useState } from "react";
import {
  CloudRain,
  Meh,
  Moon,
  SendHorizontal,
  Thermometer,
  TrafficCone,
  type LucideIcon,
} from "lucide-react";
import type { Activity } from "@/shared/activity";
import type { DisruptionType } from "@/shared/common";
import { planBTexts } from "@/components/trip-texts";
import { MAX_TEXT_LENGTH, reasonProblem } from "@/lib/planB/requestBody";

type Props = {
  /** What the pop-up is "instead of" if nothing else is named (REQ-2.1). */
  nextUp: Activity | undefined;
  onChoose: (
    reason: { type: DisruptionType; text: string },
    shownNextUp: Activity | null,
  ) => void;
};

const icons: Record<string, LucideIcon> = {
  rain: CloudRain,
  tired: Moon,
  bored: Meh,
  sick: Thermometer,
  traffic: TrafficCone,
};

// Two rows as in the design: three tiles, then two wider ones (a 6-column grid).
const tileSpan = [
  "col-span-2",
  "col-span-2",
  "col-span-2",
  "col-span-3",
  "col-span-3",
];

/** The reasons and the free-text box (REQ-2.1, 2.2). A reason starts Plan B at once. */
export function ReasonStep({ nextUp, onChoose }: Props) {
  const [text, setText] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  function choose(type: DisruptionType) {
    const problem = reasonProblem(type, text);
    setMessage(problem);
    if (!problem) onChoose({ type, text: text.trim() }, nextUp ?? null);
  }

  return (
    <div className="grid gap-4">
      <p className="text-sm text-white/90">
        {nextUp ? (
          <span className="font-semibold text-white">
            {planBTexts.nextUp(nextUp.name, nextUp.time)}
          </span>
        ) : (
          planBTexts.nothingNext
        )}
      </p>
      <div className="grid grid-cols-6 gap-3">
        {planBTexts.reasons.map((reason, index) => {
          const Icon = icons[reason.type];
          return (
            <button
              key={reason.type}
              type="button"
              onClick={() => choose(reason.type)}
              className={`${tileSpan[index]} flex min-h-20 flex-col items-center justify-center gap-2 rounded-2xl border border-white/30 bg-white/5 font-semibold text-white hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-teal-300`}
            >
              <Icon aria-hidden className="size-6 text-teal-300" />
              {reason.label}
            </button>
          );
        })}
      </div>
      <div className="grid gap-1.5">
        <label htmlFor="plan-b-text" className="text-sm font-bold text-white">
          {planBTexts.freeTextLabel}
        </label>
        <div className="relative">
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
            className="min-h-24 w-full rounded-2xl border border-white/30 bg-white/5 py-3 pr-16 pl-4 text-white placeholder:text-white/60 focus-visible:ring-2 focus-visible:ring-teal-300 focus-visible:outline-none"
          />
          <button
            type="button"
            aria-label={planBTexts.find}
            onClick={() => choose("free_text")}
            className="absolute right-3 bottom-3 flex size-11 items-center justify-center rounded-full bg-teal-700 text-white hover:bg-teal-600 focus-visible:ring-2 focus-visible:ring-teal-300"
          >
            <SendHorizontal aria-hidden className="size-5" />
          </button>
        </div>
        <div className="flex justify-between text-xs text-white/80">
          <span role="alert" className="font-medium text-red-300">
            {message}
          </span>
          <span>
            {text.length}/{MAX_TEXT_LENGTH}
          </span>
        </div>
      </div>
    </div>
  );
}
