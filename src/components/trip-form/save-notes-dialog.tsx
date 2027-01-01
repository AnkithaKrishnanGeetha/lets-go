"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

type Props = {
  /** The texts to confirm (saveNotes); the dialog is open while there is at least one. */
  notes: string[];
  onContinue: () => void;
  onCancel: () => void;
};

/**
 * Edit trip (REQ-1.6, decision #47): asked before saving when activities on removed days would be
 * deleted and/or the destination changed. One dialog for both. "Cancel" goes back to the form
 * with everything kept; "Continue" saves.
 */
export function SaveNotesDialog({ notes, onContinue, onCancel }: Props) {
  return (
    <Dialog
      open={notes.length > 0}
      onOpenChange={(next) => !next && onCancel()}
    >
      <DialogContent>
        <SaveNotesBody
          notes={notes}
          onContinue={onContinue}
          onCancel={onCancel}
        />
      </DialogContent>
    </Dialog>
  );
}

/** What is inside the dialog. Separate so tests can render it without the portal. */
export function SaveNotesBody({ notes, onContinue, onCancel }: Props) {
  return (
    <>
      <DialogTitle>Before you save</DialogTitle>
      <DialogDescription asChild>
        <div className="flex flex-col gap-2">
          {notes.map((note) => (
            <p key={note}>{note}</p>
          ))}
        </div>
      </DialogDescription>
      <div className="flex flex-wrap justify-end gap-3">
        <Button
          type="button"
          variant="ghost"
          onClick={onCancel}
          className="min-h-11 rounded-full px-6"
        >
          Cancel
        </Button>
        <Button
          type="button"
          onClick={onContinue}
          className="min-h-11 rounded-full bg-teal-700 px-6 text-white hover:bg-teal-600"
        >
          Continue
        </Button>
      </div>
    </>
  );
}
