"use client";

import { X } from "lucide-react";
import { useRef } from "react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { ConfirmChoice } from "@/components/plan-b/confirm-choice";
import { LocationStep } from "@/components/plan-b/location-step";
import { OptionsStep } from "@/components/plan-b/options-step";
import { PlanBMessage } from "@/components/plan-b/plan-b-messages";
import { ReasonStep } from "@/components/plan-b/reason-step";
import { planBTexts } from "@/components/trip-texts";
import { acceptErrorToShow } from "@/lib/planB/errors";
import { nextUpActivity } from "@/lib/planB/nextUp";
import type { useAccept } from "@/lib/planB/useAccept";
import type { usePlanB } from "@/lib/planB/usePlanB";
import { timeNow } from "@/lib/dayView";
import { todayIso } from "@/lib/tripForm/pastDates";
import type { Activity } from "@/shared/activity";
import type { Transport } from "@/shared/common";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Gives the focus back to what opened the pop-up (B-23). */
  onCloseFocus: () => void;
  planB: ReturnType<typeof usePlanB>;
  accept: ReturnType<typeof useAccept>;
  destinationName: string;
  transport: Transport;
  today: string;
  activities: Activity[];
};

/** The Plan B pop-up (REQ-2.1): one step at a time, built on the shared Dialog. */
export function PlanBDialog({
  open,
  onOpenChange,
  onCloseFocus,
  planB,
  accept,
  destinationName,
  transport,
  today,
  activities,
}: Props) {
  const { state } = planB;
  const chooseTrigger = useRef<HTMLElement | null>(null);
  const wide =
    state.step === "options" ||
    state.step === "none" ||
    state.step === "all_found";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        // The pop-up has no visible title or intro (owner request, 23 Dec 2026): the reasons start
        // it. The title stays for screen readers; there is no description to point to.
        aria-describedby={undefined}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onCloseFocus();
        }}
        // B-22: Escape in the place box only closes its suggestion list, not the whole pop-up.
        onEscapeKeyDown={(event) => {
          // While the confirmation is open, Escape closes only the confirmation. The nested dialog
          // does not always get the key first, so the pop-up cancels it here (PR #36 review).
          if (accept.pending !== null) {
            event.preventDefault();
            accept.cancel();
            return;
          }
          const active = document.activeElement;
          if (
            active instanceof HTMLElement &&
            active.dataset.listOpen === "true"
          ) {
            event.preventDefault();
          }
        }}
        className={`border border-white/20 bg-[#0a1a30] pt-14 text-white ${wide ? "lg:max-w-4xl" : ""}`}
      >
        <DialogTitle className="sr-only">{planBTexts.title}</DialogTitle>
        <DialogClose
          aria-label={planBTexts.close}
          className="absolute top-3 right-3 flex size-11 items-center justify-center rounded-full text-white hover:bg-white/10"
        >
          <X aria-hidden className="size-5" />
        </DialogClose>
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
            locating={state.locating}
            onUseMyLocation={planB.requestDeviceLocation}
            onChoose={planB.chooseLocation}
            onSkip={planB.skipToDestination}
          />
        ) : null}
        {state.step === "waiting" ? (
          <div className="grid gap-2">
            <PlanBMessage text={planBTexts.waiting} />
            {state.discloseInWaiting ? (
              <p className="text-sm text-white">
                {planBTexts.waitingDisclosure}
              </p>
            ) : null}
          </div>
        ) : null}
        {state.step === "error" && state.error ? (
          <div className="grid gap-3">
            <PlanBMessage tone="error" text={state.error.message} />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={planB.retry}
                className="min-h-11 rounded-full bg-teal-700 px-6 font-semibold text-white hover:bg-teal-600"
              >
                {planBTexts.tryAgain}
              </button>
              <button
                type="button"
                onClick={planB.changeReason}
                className="min-h-11 rounded-full border border-white/40 px-5 font-semibold text-white hover:bg-white/10"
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
            nowTime={timeNow()}
            onRefresh={planB.refresh}
            onChangeReason={planB.changeReason}
            onChangeLocation={planB.changeLocation}
            onEarlier={planB.earlier}
            onNewer={planB.newer}
            onShowOptions={planB.showOptions}
            acceptError={acceptErrorToShow(
              accept.failure,
              state.sets[state.shown]?.requestId,
            )}
            onChoose={(choice, trigger) => {
              chooseTrigger.current = trigger;
              accept.ask(choice);
            }}
          />
        ) : null}
        <ConfirmChoice
          pending={accept.pending}
          saving={accept.saving}
          onConfirm={() => void accept.confirm()}
          onCancel={accept.cancel}
          onCloseFocus={() => {
            // Back to the tapped "Choose this" (Cancel, Escape, a failed save). After a saved
            // choice the pop-up closes too and the button is gone: nothing to do here.
            // Deferred: the closing confirmation still holds the focus trap in this moment.
            const trigger = chooseTrigger.current;
            setTimeout(() => {
              if (trigger?.isConnected) trigger.focus();
            }, 0);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
