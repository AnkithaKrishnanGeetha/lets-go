"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { SaveNotesDialog } from "./save-notes-dialog";
import { TripFormFields } from "./trip-form-fields";
import { TripScenery } from "@/components/trip-scenery";
import { tripTexts } from "@/components/trip-texts";
import { useTripData } from "@/components/trip-context";
import { Button } from "@/components/ui/button";
import { updateTrip } from "@/lib/apiClient";
import { pendingAgeError } from "@/lib/tripForm/childAgeInput";
import { saveNotes, withoutRemovedDays } from "@/lib/tripForm/editRules";
import { formFromTrip } from "@/lib/tripForm/formFromTrip";
import { formMessages } from "@/lib/tripForm/messages";
import { useTripForm } from "@/lib/tripForm/useTripForm";
import { ownerTripPath } from "@/lib/tripLinks";
import { editLimitMessages } from "@/shared/editLimits";

const backLink =
  "inline-flex min-h-11 items-center rounded-full border border-white/70 bg-white/20 px-6 font-semibold text-white hover:bg-white/30";

// What the screen may show: the form only once the trip was loaded fresh from the server.
type FreshLoad = "loading" | "ready" | "failed";

/**
 * Edit trip (REQ-1.6): the Create trip form, filled from the trip, without the deletion choice.
 * No tab bar: "Cancel" and "Save trip" leave it. An ended trip can't be edited.
 *
 * The trip is loaded again when the screen opens, and the form waits for it: the copy the pages
 * already have can be hours old (a tab left open while a partner confirmed a Plan B), and a save
 * sends every activity, so an old copy would delete or undo changes made since (review D1).
 */
export function EditTripScreen() {
  const { refreshTrip } = useTripData();
  const [load, setLoad] = useState<FreshLoad>("loading");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    refreshTrip().then((ok) => {
      if (current) setLoad(ok ? "ready" : "failed");
    });
    return () => {
      current = false;
    };
  }, [refreshTrip, attempt]);

  return (
    <>
      <TripScenery src="/images/scenery-form.webp" />
      <main className="relative mx-auto w-full max-w-xl px-5 pb-16 pt-6">
        <h1 className="mb-5 text-3xl font-bold text-white drop-shadow-md">
          Edit trip
        </h1>
        {load === "loading" ? (
          <p role="status" className="text-white">
            {tripTexts.loading}
          </p>
        ) : load === "failed" ? (
          <section className="flex flex-col items-start gap-4">
            <p role="alert" className="text-white">
              {formMessages.loadFailed}
            </p>
            <Button
              type="button"
              onClick={() => {
                setLoad("loading");
                setAttempt((n) => n + 1);
              }}
              className="min-h-11 rounded-full bg-teal-700 px-6 text-white hover:bg-teal-600"
            >
              {tripTexts.retry}
            </Button>
          </section>
        ) : (
          <FreshEditTrip />
        )}
      </main>
    </>
  );
}

/** The freshly loaded trip: the form, or the ended-trip message. */
function FreshEditTrip() {
  const { token, data, today } = useTripData();
  return today > data.trip.endDate ? (
    <section className="flex flex-col items-start gap-4">
      <p role="alert" className="text-white">
        {editLimitMessages.tripEnded}
      </p>
      <Link href={ownerTripPath(token)} className={backLink}>
        Back to your trip
      </Link>
    </section>
  ) : (
    <EditTripForm />
  );
}

function EditTripForm() {
  const router = useRouter();
  const { token, data, today, showTrip, showToast } = useTripData();
  // The trip as freshly loaded when the screen opened: the form starts from it, and the past-days
  // rule and the dialog compare with it (a later quiet reload must not move the goalposts).
  const [stored] = useState(data.trip);
  const form = useTripForm((trip) => updateTrip(token, trip, today), {
    initial: formFromTrip(stored),
    today,
    edit: { stored },
    // Activities on removed days are dropped on "Continue", so they never block the check.
    prepare: withoutRemovedDays,
  });
  const [notes, setNotes] = useState<string[]>([]);
  const [ageText, setAgeText] = useState("");
  const [pendingAgeNotice, setPendingAgeNotice] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  // Counts failed Save taps; each one moves focus to the first field with an error.
  const [failedTaps, setFailedTaps] = useState(0);
  useEffect(() => {
    if (failedTaps === 0) return;
    formRef.current
      ?.querySelector<HTMLElement>('[aria-invalid="true"]')
      ?.focus();
  }, [failedTaps]);
  const disabled = form.saving || form.saved;

  async function save() {
    setNotes([]);
    const result = await form.submit();
    if (!result.ok) {
      setFailedTaps((n) => n + 1);
      return;
    }
    // Navigate only after the save succeeded (see useTripForm). The pages show the saved trip
    // at once, without asking the server again.
    showTrip(result.value);
    showToast(formMessages.tripSaved);
    router.push(ownerTripPath(token));
  }

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    // An age typed but not added would be dropped silently: stop and say so.
    const pending = pendingAgeError(ageText);
    setPendingAgeNotice(pending);
    if (pending || !form.check()) {
      setFailedTaps((n) => n + 1);
      return;
    }
    const toConfirm = saveNotes(stored, form.state);
    if (toConfirm.length > 0) setNotes(toConfirm);
    else void save();
  }

  return (
    <>
      <form
        ref={formRef}
        onSubmit={onSubmit}
        noValidate
        className="flex flex-col gap-4"
      >
        <TripFormFields
          state={form.state}
          dispatch={form.dispatch}
          errors={form.errors}
          disabled={disabled}
          edit={{ stored, today }}
          ageText={ageText}
          onAgeText={(text) => {
            setAgeText(text);
            setPendingAgeNotice(null);
          }}
          pendingAgeNotice={pendingAgeNotice}
          withDeletion={false}
        />
        {form.formError ? (
          <p
            role="alert"
            className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
          >
            {form.formError}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link href={ownerTripPath(token)} className={backLink}>
            Cancel
          </Link>
          <Button
            type="submit"
            disabled={disabled}
            className="min-h-12 rounded-full bg-teal-700 px-12 text-base font-semibold text-white hover:bg-teal-600"
          >
            {disabled ? "Saving…" : "Save trip"}
          </Button>
        </div>
      </form>
      <SaveNotesDialog
        notes={notes}
        onContinue={() => void save()}
        onCancel={() => setNotes([])}
      />
    </>
  );
}
