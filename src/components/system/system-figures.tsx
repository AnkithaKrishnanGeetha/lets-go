import { Database } from "lucide-react";
import { cardStyle } from "@/components/card-style";
import type { SystemStatus } from "@/shared/systemApi";
import { ActivityChart } from "./activity-chart";

const UNAVAILABLE = "unavailable";

/** "25 Dec 2026" for an ISO time, in UTC. */
function dateLabel(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/**
 * The creation date of the newest applied migration (Drizzle stores when the file was generated,
 * not when it was applied); "none" when no migration was applied, "unavailable" without figures.
 */
function latestMigration(migrations: SystemStatus["migrations"]): string {
  if (migrations === null) return UNAVAILABLE;
  return migrations.latestAt ? dateLabel(migrations.latestAt) : "none";
}

function Row({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex justify-between gap-4 py-1 text-sm">
      <dt>{label}</dt>
      <dd className="font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

/** The figures of the system dashboard (REQ-5.2), shown after the right owner key. */
export function SystemFigures({ status }: { status: SystemStatus }) {
  const ok = status.database.status === "ok";
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <section className={`${cardStyle} p-5`} aria-label="Database">
        <p className="flex items-center gap-2 font-semibold">
          <Database className="size-4" aria-hidden="true" />
          <span
            className={`size-2.5 rounded-full ${ok ? "bg-teal-600" : "bg-red-600"}`}
            aria-hidden="true"
          />
          {ok ? "Database ok" : "Database unavailable"}
        </p>
        <dl className="mt-3">
          <Row
            label="Answer time"
            value={
              status.database.answerMs === null
                ? UNAVAILABLE
                : `${status.database.answerMs} ms`
            }
          />
          <Row
            label="Migrations applied"
            value={status.migrations?.applied ?? UNAVAILABLE}
          />
          <Row
            label="Latest migration (created)"
            value={latestMigration(status.migrations)}
          />
        </dl>
      </section>

      <section className={`${cardStyle} p-5`} aria-label="Trips and Plan B">
        <p className="font-semibold">Trips and Plan B</p>
        <dl className="mt-3">
          <Row
            label="Trips stored"
            value={status.trips?.stored ?? UNAVAILABLE}
          />
          <Row
            label="Due for deletion (7 days)"
            value={status.trips?.dueForDeletion7d ?? UNAVAILABLE}
          />
          <Row
            label="Plan B requests (all time)"
            value={status.planB?.requested ?? UNAVAILABLE}
          />
          <Row
            label="Plan B accepted (all time)"
            value={status.planB?.accepted ?? UNAVAILABLE}
          />
        </dl>
      </section>

      <section
        className={`${cardStyle} p-5 sm:col-span-2`}
        aria-label="Activity"
      >
        {status.activity ? (
          <ActivityChart activity={status.activity} />
        ) : (
          <p className="text-sm">Activity per day: {UNAVAILABLE}</p>
        )}
      </section>

      <section
        className={`${cardStyle} p-5 sm:col-span-2`}
        aria-label="Rate limits"
      >
        <p className="font-semibold">Rate limits (configured)</p>
        <dl className="mt-3">
          <Row
            label="Plan B requests per trip per 10 minutes"
            value={status.rateLimits.planBPer10Min}
          />
          <Row
            label="Place searches per caller per minute"
            value={status.rateLimits.placesPerMinute}
          />
        </dl>
      </section>
    </div>
  );
}
