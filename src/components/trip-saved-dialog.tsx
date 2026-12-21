"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { mailtoLink } from "@/lib/tripLinks";

type Props = {
  open: boolean;
  /** The full owner link (without ?saved=1). */
  link: string;
  onClose: () => void;
};

/** "Trip saved" (REQ-4.1): the owner link is shown once here, to copy or email to yourself. */
export function TripSavedDialog({ open, link, onClose }: Props) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <TripSavedBody link={link} onClose={onClose} />
      </DialogContent>
    </Dialog>
  );
}

/** What is inside the dialog. Separate so tests can render it without the portal. */
export function TripSavedBody({
  link,
  onClose,
}: {
  link: string;
  onClose: () => void;
}) {
  const [copy, setCopy] = useState<"idle" | "copied" | "failed">("idle");
  // Counts successful copies, so a second tap restarts the 2.5 s timer.
  const [copies, setCopies] = useState(0);

  // "Copied" goes back to "Copy link" after a moment, so a second copy gives feedback again.
  useEffect(() => {
    if (copy !== "copied") return;
    const timer = setTimeout(() => setCopy("idle"), 2500);
    return () => clearTimeout(timer);
  }, [copy, copies]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopy("copied");
      setCopies((n) => n + 1);
    } catch {
      setCopy("failed");
    }
  }

  return (
    <>
      <div className="flex flex-col items-center gap-2 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-green-100 text-green-700">
          <Check aria-hidden className="size-6" />
        </span>
        <DialogTitle>Your trip is saved</DialogTitle>
        <DialogDescription>
          Save this link. It&apos;s the only way back to your trip.
        </DialogDescription>
      </div>
      <input
        readOnly
        aria-label="Your trip link"
        value={link}
        onFocus={(event) => event.currentTarget.select()}
        className="min-h-11 w-full rounded-full border border-neutral-300 bg-neutral-50 px-4 text-sm"
      />
      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={copyLink}
          className="min-h-11 rounded-full"
        >
          {copy === "copied" ? "Copied" : "Copy link"}
        </Button>
        <Button asChild variant="outline" className="min-h-11 rounded-full">
          <a href={mailtoLink(link)}>Email it to me</a>
        </Button>
      </div>
      {/* Always in the page, so screen readers announce "Link copied" when it appears. */}
      <p role="status" className="sr-only">
        {copy === "copied" ? "Link copied" : ""}
      </p>
      {copy === "failed" ? (
        <p role="alert" className="text-sm text-red-700">
          We couldn&apos;t copy the link. Select it above and copy it by hand.
        </p>
      ) : null}
      <p className="text-center text-xs text-neutral-600">
        No email app? Use Copy link.
      </p>
      <p className="text-center text-xs text-neutral-600">
        There are no accounts. Anyone with this link can open and change your
        trip, so keep it private.
      </p>
      <Button
        type="button"
        onClick={onClose}
        className="min-h-12 rounded-full bg-teal-700 text-base font-semibold text-white hover:bg-teal-600"
      >
        Go to my trip
      </Button>
    </>
  );
}
