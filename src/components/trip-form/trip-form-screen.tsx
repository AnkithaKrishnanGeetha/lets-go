"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ActivitiesSection } from "./activities-section";
import { DatesSection } from "./dates-section";
import { DeletionSection } from "./deletion-section";
import { DestinationSection } from "./destination-section";
import { GroupSection } from "./group-section";
import { TransportSection } from "./transport-section";
import { Button } from "@/components/ui/button";
import { createTrip } from "@/lib/apiClient";
import { useTripForm } from "@/lib/tripForm/useTripForm";
import { pendingAgeError } from "@/lib/tripForm/childAgeInput";
import { savedTripPath } from "@/lib/tripLinks";

/** Create trip screen (REQ-1.4): the form, Save, and on success the trip page with "Trip saved". */
export function TripFormScreen() {
  const router = useRouter();
  // `save` only calls the API. Navigating happens below, after submit() says ok: if it
  // happened inside `save`, a failure after the trip was saved would unlock Save again.
  const form = useTripForm(createTrip);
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
  const section = {
    state: form.state,
    dispatch: form.dispatch,
    errors: form.errors,
    disabled,
  };

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    // An age typed but not added would be dropped silently: stop and say so.
    const pending = pendingAgeError(ageText);
    setPendingAgeNotice(pending);
    if (pending) {
      setFailedTaps((n) => n + 1);
      return;
    }
    const result = await form.submit();
    if (result.ok) router.push(savedTripPath(result.value.ownerToken));
    else setFailedTaps((n) => n + 1);
  }

  return (
    <div className="relative flex flex-1 flex-col overflow-hidden bg-[#07111f]">
      {/* Decorative photo; the gradient keeps the title readable. */}
      <Image
        src="/images/scenery-form.webp"
        alt=""
        fill
        priority
        sizes="100vw"
        className="object-cover"
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-gradient-to-b from-[#0a1a30]/50 via-[#0a1a30]/30 to-[#07111f]/70"
      />
      <main className="relative mx-auto w-full max-w-xl px-5 pb-16 pt-6">
        <Link
          href="/"
          className="mb-4 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-white hover:underline"
        >
          <ArrowLeft aria-hidden className="size-4" /> Back
        </Link>
        <h1 className="mb-5 text-3xl font-bold text-white drop-shadow-md">
          Create your trip
        </h1>
        <form
          ref={formRef}
          onSubmit={onSubmit}
          noValidate
          className="flex flex-col gap-4"
        >
          <DestinationSection {...section} />
          <DatesSection {...section} />
          <GroupSection
            {...section}
            ageText={ageText}
            onAgeText={(text) => {
              setAgeText(text);
              setPendingAgeNotice(null);
            }}
            pendingAgeNotice={pendingAgeNotice}
          />
          <TransportSection {...section} />
          <ActivitiesSection {...section} />
          <DeletionSection {...section} />
          {form.formError ? (
            <p
              role="alert"
              className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
            >
              {form.formError}
            </p>
          ) : null}
          <Button
            type="submit"
            disabled={disabled}
            className="min-h-12 self-center rounded-full bg-teal-700 px-12 text-base font-semibold text-white hover:bg-teal-600"
          >
            {form.saving || form.saved ? "Saving…" : "Save trip"}
          </Button>
        </form>
      </main>
    </div>
  );
}
