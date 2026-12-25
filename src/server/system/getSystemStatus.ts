import "server-only";
import { pingDatabase } from "@/server/db/healthQueries";
import { DATABASE_TIMEOUT_MS, withTimeout } from "@/server/db/withTimeout";
import {
  countMigrations,
  countPlanB,
  countTrips,
  planBRequestsPerDay,
  tripsSavedPerDay,
  type DayCount,
} from "@/server/db/systemQueries";
import { log } from "@/server/logging/log";
import { errorCodeOf, traced } from "@/server/logging/traced";
import { placesSearchRule, planBRule } from "@/server/ratelimit/rateLimitRules";
import {
  ACTIVITY_DAYS,
  type ActivityDay,
  type SystemStatus,
} from "@/shared/systemApi";

const DAY_MS = 24 * 60 * 60 * 1000;
// A trip is deleted once its deletion date has passed (REQ-4.4), so "within 7 days" means a
// deletion date up to today + 6.
const DELETION_WINDOW_DAYS = 7;

/** "YYYY-MM-DD" of a moment, in UTC. */
function utcDay(moment: Date): string {
  return moment.toISOString().slice(0, 10);
}

/** Midnight UTC at the start of the day `moment` is in. */
function startOfUtcDay(moment: Date): Date {
  return new Date(utcDay(moment) + "T00:00:00.000Z");
}

/** The last ACTIVITY_DAYS UTC days, oldest first, ending with today; days without rows get 0. */
export function fillActivity(
  today: Date,
  trips: DayCount[],
  planBRequests: DayCount[],
): ActivityDay[] {
  const first = startOfUtcDay(today).getTime() - (ACTIVITY_DAYS - 1) * DAY_MS;
  const on = (rows: DayCount[], day: string) =>
    rows.find((r) => r.day === day)?.count ?? 0;
  return Array.from({ length: ACTIVITY_DAYS }, (_, i) => {
    const day = utcDay(new Date(first + i * DAY_MS));
    return {
      day,
      tripsSaved: on(trips, day),
      planBRequests: on(planBRequests, day),
    };
  });
}

/** Asks the database for every figure; throws if it fails. */
async function collectFigures(
  now: Date,
  rateLimits: SystemStatus["rateLimits"],
): Promise<SystemStatus> {
  const started = performance.now();
  await pingDatabase();
  const answerMs = Math.round(performance.now() - started);

  const since = new Date(
    startOfUtcDay(now).getTime() - (ACTIVITY_DAYS - 1) * DAY_MS,
  );
  const until = utcDay(
    new Date(now.getTime() + (DELETION_WINDOW_DAYS - 1) * DAY_MS),
  );
  const [trips, tripsPerDay, planBPerDay, planB, migrations] =
    await Promise.all([
      countTrips(until),
      tripsSavedPerDay(since),
      planBRequestsPerDay(since),
      countPlanB(),
      countMigrations(),
    ]);

  return {
    database: { status: "ok", answerMs },
    migrations: {
      applied: migrations.applied,
      latestAt:
        migrations.latestMillis === null
          ? null
          : new Date(migrations.latestMillis).toISOString(),
    },
    trips,
    activity: fillActivity(now, tripsPerDay, planBPerDay),
    planB,
    rateLimits,
  };
}

/**
 * The figures of the system dashboard (REQ-5.2). Counts only. If the database fails, its status
 * is "failed", every figure from it is null, and only a short error code goes to the log. The
 * database has 5 seconds for everything (like GET /api/v1/health), so a paused project shows
 * "Database unavailable" instead of waiting until the function times out.
 */
export const getSystemStatus = traced(
  "server/system/getSystemStatus.ts",
  "getSystemStatus",
  async (now: Date = new Date()): Promise<SystemStatus> => {
    const rateLimits = {
      planBPer10Min: planBRule().limit,
      placesPerMinute: placesSearchRule().limit,
    };
    try {
      return await withTimeout(
        collectFigures(now, rateLimits),
        DATABASE_TIMEOUT_MS,
      );
    } catch (error) {
      log("error", "system_status_failed", { errorCode: errorCodeOf(error) });
      return {
        database: { status: "failed", answerMs: null },
        migrations: null,
        trips: null,
        activity: null,
        planB: null,
        rateLimits,
      };
    }
  },
);
