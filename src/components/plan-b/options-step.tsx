import { planBTexts } from "@/components/trip-texts";
import { OptionCard } from "@/components/plan-b/option-card";
import { PlanBMessage } from "@/components/plan-b/plan-b-messages";
import { planBErrorTexts } from "@/lib/planB/errors";
import { optionCardView, travelNote } from "@/lib/planB/optionView";
import { hasFewOptions, type PlanBState } from "@/lib/planB/session";
import type { Transport } from "@/shared/common";

type Props = {
  state: PlanBState;
  transport: Transport;
  today: string;
  onRefresh: () => void;
  onChangeReason: () => void;
  onChangeLocation: () => void;
  onEarlier: () => void;
  onNewer: () => void;
  onShowOptions: () => void;
};

const secondary =
  "min-h-11 rounded-full border border-teal-700 px-5 font-medium text-teal-900 hover:bg-teal-50";

/** The option cards and what is under them (REQ-2.3, 2.5), or the "nothing found" messages. */
export function OptionsStep({
  state,
  transport,
  today,
  onRefresh,
  onChangeReason,
  onChangeLocation,
  onEarlier,
  onNewer,
  onShowOptions,
}: Props) {
  const set = state.sets[state.shown];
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
          <h3 className="text-lg font-semibold">
            {state.affected
              ? planBTexts.insteadOf(state.affected.name)
              : planBTexts.ideas}
          </h3>
          {state.error ? (
            <PlanBMessage tone="error" text={state.error.message} />
          ) : null}
          {hasFewOptions(state) ? (
            <PlanBMessage text={planBTexts.fewOptions} />
          ) : null}
          <ul className="grid gap-3 lg:grid-cols-3">
            {set.options.map((option) => (
              <OptionCard
                key={option.id}
                view={optionCardView(option, { transport, today })}
              />
            ))}
          </ul>
          {note ? <p className="text-xs text-neutral-600">{note}</p> : null}
          <p className="text-xs text-neutral-600">{planBTexts.choosingNext}</p>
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
          className="min-h-11 justify-self-start underline"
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
              className="min-h-11 underline"
            >
              {planBTexts.earlier}
            </button>
          ) : null}
          {canGoNewer ? (
            <button
              type="button"
              onClick={onNewer}
              className="min-h-11 underline"
            >
              {planBTexts.newer}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
