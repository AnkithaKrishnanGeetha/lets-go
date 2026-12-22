import Link from "next/link";
import { dayTexts } from "@/components/trip-texts";
import { ownerTripPath } from "@/lib/tripLinks";

/** The day in the address is not a real day of this trip (the trip itself loaded fine). */
export function DayNotFound({ token }: { token: string }) {
  return (
    <section className="flex flex-col items-start gap-4">
      <h1 className="text-2xl font-bold">{dayTexts.notFound}</h1>
      <Link
        href={ownerTripPath(token)}
        className="inline-flex min-h-11 items-center rounded-full bg-teal-700 px-6 font-semibold hover:bg-teal-600"
      >
        {dayTexts.backToTrip}
      </Link>
    </section>
  );
}
