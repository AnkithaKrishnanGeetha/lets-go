"use client";

import { X } from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { LocationStep } from "@/components/plan-b/location-step";
import { OptionsStep } from "@/components/plan-b/options-step";
import { PlanBMessage } from "@/components/plan-b/plan-b-messages";
import { ReasonStep } from "@/components/plan-b/reason-step";
import { planBTexts } from "@/components/trip-texts";
import { nextUpActivity } from "@/lib/planB/nextUp";
import type { usePlanB } from "@/lib/planB/usePlanB";
import { timeNow } from "@/lib/dayView";
import { todayIso } from "@/lib/tripForm/pastDates";
import type { Activity } from "@/shared/activity";
import type { Transport } from "@/shared/common";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  planB: ReturnType<typeof usePlanB>;
  destinationName: string;
  transport: Transport;
  today: string;
  activities: Activity[];
};

/** The Plan B pop-up (REQ-2.1): one step at a time, built on the shared Dialog. */
export function PlanBDialog({
  open,
  onOpenChange,
  planB,
  destinationName,
  transport,
  today,
  activities,
}: Props) {
  const { state } = planB;
  const wide =
    state.step === "options" ||
    state.step === "none" ||
    state.step === "all_found";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={wide ? "lg:max-w-4xl" : undefined}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <DialogTitle>{planBTexts.title}</DialogTitle>
            <DialogDescription>{planBTexts.intro}</DialogDescription>
          </div>
          <DialogClose
            aria-label={planBTexts.close}
            className="flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-neutral-100"
          >
            <X aria-hidden className="size-5" />
          </DialogClose>
        </div>
        {state.step === "reason" ? (
          <ReasonStep
            nextUp={nextUpActivity(activities, {
              day: todayIso(),
              time: timeNow(),
            })}
            onChoose={planB.chooseReason}
          />
        ) : null}
        {state.step === "location" ? (
          <LocationStep
            destinationName={destinationName}
            failed={state.locationFailed}
            onUseMyLocation={planB.requestDeviceLocation}
            onChoose={planB.chooseLocation}
            onSkip={planB.skipToDestination}
          />
        ) : null}
        {state.step === "waiting" ? (
          <PlanBMessage text={planBTexts.waiting} />
        ) : null}
        {state.step === "error" && state.error ? (
          <div className="grid gap-3">
            <PlanBMessage tone="error" text={state.error.message} />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={planB.retry}
                className="min-h-11 rounded-full bg-teal-700 px-6 font-medium text-white hover:bg-teal-800"
              >
                {planBTexts.tryAgain}
              </button>
              <button
                type="button"
                onClick={planB.changeReason}
                className="min-h-11 rounded-full border border-teal-700 px-5 font-medium text-teal-900 hover:bg-teal-50"
              >
                {planBTexts.changeReason}
              </button>
            </div>
          </div>
        ) : null}
        {wide ? (
          <OptionsStep
            state={state}
            transport={transport}
            today={today}
            onRefresh={planB.refresh}
            onChangeReason={planB.changeReason}
            onChangeLocation={planB.changeLocation}
            onEarlier={planB.earlier}
            onNewer={planB.newer}
            onShowOptions={planB.showOptions}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
