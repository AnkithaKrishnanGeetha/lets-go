"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { planBTexts } from "@/components/trip-texts";
import type { PendingChoice } from "@/lib/planB/useAccept";

type Props = {
  pending: PendingChoice | null;
  saving: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  /** Where the focus goes when the confirmation closes (Radix would guess; Safari loses it). */
  onCloseFocus: () => void;
};

/**
 * "Please check any booked activities yourself" with Confirm and Cancel (REQ-2.6). Cancel changes
 * nothing. While saving, both buttons are disabled and Confirm says "Saving…".
 */
export function ConfirmChoice({
  pending,
  saving,
  onConfirm,
  onCancel,
  onCloseFocus,
}: Props) {
  return (
    <Dialog
      open={pending !== null}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <DialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onCloseFocus();
        }}
        className="border border-white/20 bg-[#0a1a30] text-white"
      >
        <DialogTitle>{planBTexts.confirmTitle}</DialogTitle>
        <DialogDescription className="text-white">
          {pending ? `${pending.name}. ` : ""}
          {pending
            ? pending.replaces
              ? planBTexts.confirmReplaces(
                  pending.replaces.name,
                  pending.replaces.time,
                  pending.replaces.place?.name,
                )
              : planBTexts.confirmAdds
            : ""}{" "}
          {planBTexts.confirmReminder}
        </DialogDescription>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onConfirm}
            disabled={saving}
            aria-busy={saving}
            className="min-h-11 rounded-full bg-teal-700 px-6 font-semibold text-white hover:bg-teal-600 disabled:opacity-60"
          >
            {saving ? planBTexts.saving : planBTexts.confirm}
          </button>
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="min-h-11 rounded-full border border-white/40 px-6 font-semibold text-white hover:bg-white/10 disabled:opacity-60"
          >
            {planBTexts.cancel}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
