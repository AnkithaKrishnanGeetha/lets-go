import type { GetTripResponse } from "@/shared/tripApi";

/** The trip body. Task 10 replaces this with the real overview; for now only the destination. */
export function TripView({ data }: { data: GetTripResponse }) {
  return (
    <section className="rounded-3xl border border-white/10 bg-white/10 p-6 backdrop-blur">
      <h1 className="text-2xl font-bold">{data.trip.destination.name}</h1>
    </section>
  );
}
