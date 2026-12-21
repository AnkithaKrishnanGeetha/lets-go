import Link from "next/link";
import { tripTexts } from "@/components/trip-texts";

/** Invalid or deleted token (REQ-4.1). */
export function TripNotFound() {
  return (
    <section className="flex flex-col items-start gap-4">
      <h1 className="text-2xl font-bold">{tripTexts.notFound}</h1>
      <Link
        href="/"
        className="inline-flex min-h-11 items-center rounded-full bg-teal-700 px-6 font-semibold hover:bg-teal-600"
      >
        {tripTexts.backToStart}
      </Link>
    </section>
  );
}
