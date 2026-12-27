import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { getDb } from "@/server/db/client";
import { isLocalDatabase } from "@/server/db/localDatabase";
import { activities, events, trips } from "@/server/db/schema";
import { hashToken } from "@/server/tokens/hashToken";
import { createTrip } from "@/server/trips/createTrip";
import { sampleTrip } from "@/server/trips/sampleTrip";
import {
  acceptPlanBResponseSchema,
  planBResponseSchema,
} from "@/shared/planBApi";

// The real routes, services and engine run; only Google is replaced by fake providers.
vi.mock("@/server/planb/googlePlanBProviders", async () => {
  const { createFakeProviders } = await import("@/server/planb/fakeProviders");
  return { createGoogleProviders: () => createFakeProviders() };
});

import { POST as planB } from "../../../trips/[token]/plan-b/route";
import { POST as accept } from "./route";

// Database test: runs against the LOCAL Supabase database only (see localDatabase.ts).
describe.skipIf(!isLocalDatabase(process.env.DATABASE_URL ?? ""))(
  "POST /api/v1/plan-b/{requestId}/accept with the real service (local Supabase)",
  () => {
    const marker = `plan-b-accept-route-${randomUUID()}`;
    let ownerToken = "";
    let tripId = "";

    beforeAll(async () => {
      vi.stubEnv("SHARE_TOKEN_SECRET", "test-secret-" + "x".repeat(32));
      vi.stubEnv("PLAN_B_ENABLED", "true");
      ownerToken = (
        await createTrip({
          ...sampleTrip,
          destination: { ...sampleTrip.destination, name: marker },
        })
      ).ownerToken;
      const [row] = await getDb()
        .select()
        .from(trips)
        .where(eq(trips.ownerTokenHash, hashToken(ownerToken)));
      tripId = row.id;
    });

    afterAll(async () => {
      const mine = await getDb()
        .select({ anonymousTripId: trips.anonymousTripId })
        .from(trips)
        .where(eq(trips.destinationName, marker));
      await getDb()
        .delete(events)
        .where(
          inArray(
            events.anonymousTripId,
            mine.map((row) => row.anonymousTripId),
          ),
        );
      await getDb().delete(trips).where(eq(trips.destinationName, marker));
      vi.unstubAllEnvs();
    });

    const now = { day: "2030-06-14", time: "09:05" };
    /** What the confirmation shows for an activity (decision #46). */
    const shownAs = (
      a: { id?: string; day: string; time?: string; name: string } | null,
    ) =>
      a?.id
        ? {
            id: a.id,
            day: a.day,
            ...(a.time ? { time: a.time } : {}),
            name: a.name,
          }
        : null;
    const acceptRequest = (
      requestId: string,
      optionId: string,
      affectedActivity: {
        id: string;
        day: string;
        time?: string;
        name: string;
      } | null,
      token = ownerToken,
    ) =>
      accept(
        new Request(`http://localhost/api/v1/plan-b/${requestId}/accept`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ optionId, now, affectedActivity }),
        }),
        { params: Promise.resolve({ requestId }) },
      );

    it("plan, accept (200), repeat (200, same answer), change the choice (200, same activity), wrong token (404)", async () => {
      const planResponse = await planB(
        new Request(`http://localhost/api/v1/trips/${ownerToken}/plan-b`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            disruption: { type: "rain" },
            location: { lat: 49.4, lng: 8.69 },
            now: { day: "2030-06-14", time: "09:00" },
          }),
        }),
        { params: Promise.resolve({ token: ownerToken }) },
      );
      const planned = planBResponseSchema.parse(await planResponse.json());
      const [first, second] = planned.options;

      // What the confirmation showed: the set's target, then (after the choice) that Plan B activity.
      const ok = await acceptRequest(
        planned.requestId,
        first.id,
        shownAs(planned.affectedActivity),
      );
      expect(ok.status).toBe(200);
      const saved = acceptPlanBResponseSchema.parse(await ok.json());
      expect(saved.activity).toMatchObject({ name: first.name, isPlanB: true });

      const rows = await getDb()
        .select()
        .from(activities)
        .where(eq(activities.tripId, tripId));
      expect(
        rows.filter((row) => row.isPlanB && row.name === first.name),
      ).toHaveLength(1);

      const again = await acceptRequest(
        planned.requestId,
        first.id,
        shownAs(saved.activity),
      );
      expect(again.status).toBe(200);
      expect(acceptPlanBResponseSchema.parse(await again.json())).toEqual(
        saved,
      );

      const changed = await acceptRequest(
        planned.requestId,
        second.id,
        shownAs(saved.activity),
      );
      expect(changed.status).toBe(200);
      const rows2 = await getDb()
        .select()
        .from(activities)
        .where(eq(activities.tripId, tripId));
      // The same activity row was changed: no second Plan B activity.
      expect(rows2).toHaveLength(rows.length);
      expect(rows2.some((row) => row.name === first.name)).toBe(false);
      expect(rows2.some((row) => row.name === second.name && row.isPlanB)).toBe(
        true,
      );

      const wrong = await acceptRequest(
        planned.requestId,
        first.id,
        null,
        "B".repeat(43),
      );
      expect(wrong.status).toBe(404);
    });
  },
);
