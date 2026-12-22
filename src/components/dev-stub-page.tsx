import { TripScenery } from "@/components/trip-scenery";

/**
 * Placeholder for a tab that is built in a later task. Clearly marked as a development stub so it
 * is never mistaken for a real feature (CLAUDE.md 15.4).
 */
export function DevStubPage({
  title,
  image,
}: {
  title: string;
  image: string;
}) {
  return (
    <>
      <TripScenery src={image} />
      <main className="relative mx-auto w-full max-w-2xl px-5 py-8">
        <section className="rounded-3xl border border-white/10 bg-white/10 p-6 backdrop-blur">
          <p className="mb-2 inline-block rounded-full bg-amber-300 px-3 py-1 text-xs font-bold uppercase tracking-wide text-black">
            Development stub
          </p>
          <h1 className="text-2xl font-bold">{title}</h1>
          <p className="mt-2 text-white/80">
            Coming soon. Nothing on this tab works yet.
          </p>
        </section>
      </main>
    </>
  );
}
