import { planBTexts } from "@/components/trip-texts";
import { OptionCard } from "@/components/plan-b/option-card";
import { PlanBMessage } from "@/components/plan-b/plan-b-messages";
import { planBErrorTexts, type PlanBError } from "@/lib/planB/errors";
import type { PendingChoice } from "@/lib/planB/useAccept";
import { optionCardView, travelNote } from "@/lib/planB/optionView";
import {
  hasFewOptions,
  replacementFor,
  type PlanBState,
} from "@/lib/planB/session";
import type { Transport } from "@/shared/common";

type Props = {
  state: PlanBState;
  transport: Transport;
  today: string;
  /** The device time now ("HH:mm"): tells a visit earlier today from a later plan. */
  nowTime: string;
  onRefresh: () => void;
  onChangeReason: () => void;
  onChangeLocation: () => void;
  onEarlier: () => void;
  onNewer: () => void;
  onShowOptions: () => void;
  /** "Confirm" failed: shown above the cards, which stay usable. */
  acceptError?: PlanBError | null;
  /** "Choose this" on a card: carries that card's own request ID (REQ-2.6, decision 39). */
  onChoose: (choice: PendingChoice, trigger: HTMLElement) => void;
};

const secondary =
  "min-h-11 rounded-full border border-white/40 px-5 font-semibold text-white hover:bg-white/10";

/** The option cards and what is under them (REQ-2.3, 2.5), or the "nothing found" messages. */
export function OptionsStep({
  state,
  transport,
  today,
  nowTime,
  onRefresh,
  onChangeReason,
  onChangeLocation,
  onEarlier,
  onNewer,
  onShowOptions,
  acceptError = null,
  onChoose,
}: Props) {
  const set = state.sets[state.shown];
  // What a choice on this set replaces: shown in the header and in the confirmation (REQ-2.6).
  const replaced = replacementFor(state, set);
  const showingCards = state.step === "options" && !!set;
  const note = travelNote(transport);
  const canGoEarlier = state.sets.length >= 2 && state.shown > 0;
  const canGoNewer = state.shown < state.sets.length - 1;
  // After "That's all we found": the options found so far can still be looked at again.
  const canShowOptions = state.step === "all_found" && state.sets.length > 0;

  return (
    <div className="grid gap-4">
      {showingCards ? (
        <>
          <h3 className="text-lg font-bold text-white">
            {replaced ? planBTexts.insteadOf(replaced.name) : planBTexts.ideas}
          </h3>
          {state.error ? (
            <div className="flex flex-wrap items-center gap-3">
              <PlanBMessage tone="error" text={state.error.message} />
              {/* A rate limit is a message only (decision of 11b); other failures can be repeated. */}
              {state.error.kind !== "rate_limited" ? (
                <button type="button" onClick={onRefresh} className={secondary}>
                  {planBTexts.tryAgain}
                </button>
              ) : null}
            </div>
          ) : null}
          {acceptError ? (
            <PlanBMessage tone="error" text={acceptError.message} />
          ) : null}
          {hasFewOptions(state) ? (
            <PlanBMessage text={planBTexts.fewOptions} />
          ) : null}
          <ul className="grid gap-3 lg:grid-cols-3">
            {set.options.map((option) => (
              <OptionCard
                key={option.id}
                view={optionCardView(option, { transport, today, nowTime })}
                onChoose={(trigger) =>
                  onChoose(
                    {
                      requestId: set.requestId,
                      optionId: option.id,
                      name: option.name,
                      replaces: replacementFor(state, set),
                    },
                    trigger,
                  )
                }
              />
            ))}
          </ul>
          {note ? <p className="text-xs text-white">{note}</p> : null}
        </>
      ) : (
        <PlanBMessage
          text={
            state.step === "none" ? planBTexts.none : planBErrorTexts.allFound
          }
        />
      )}
      <div className="flex flex-wrap gap-2">
        {state.step !== "none" && state.step !== "all_found" ? (
          <button type="button" onClick={onRefresh} className={secondary}>
            {planBTexts.showOther}
          </button>
        ) : null}
        <button type="button" onClick={onChangeReason} className={secondary}>
          {planBTexts.changeReason}
        </button>
        <button type="button" onClick={onChangeLocation} className={secondary}>
          {planBTexts.changeLocation}
        </button>
      </div>
      {canShowOptions ? (
        <button
          type="button"
          onClick={onShowOptions}
          className="min-h-11 justify-self-start font-medium text-white underline"
        >
          {planBTexts.backToOptions}
        </button>
      ) : null}
      {!canShowOptions && (canGoEarlier || (canGoNewer && showingCards)) ? (
        <div className="flex flex-wrap gap-4">
          {canGoEarlier ? (
            <button
              type="button"
              onClick={onEarlier}
              className="min-h-11 font-medium text-white underline"
            >
              {planBTexts.earlier}
            </button>
          ) : null}
          {canGoNewer ? (
            <button
              type="button"
              onClick={onNewer}
              className="min-h-11 font-medium text-white underline"
            >
              {planBTexts.newer}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
