import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { getDb } from "@/server/db/client";
import { isLocalDatabase } from "@/server/db/localDatabase";
import { trips } from "@/server/db/schema";
import { hashToken } from "@/server/tokens/hashToken";
import {
  createTripResponseSchema,
  getTripResponseSchema,
} from "@/shared/tripApi";
import { POST } from "./route";
import { GET } from "./[token]/route";

// Database test through the real routes: runs against the LOCAL Supabase database only.
describe.skipIf(!isLocalDatabase(process.env.DATABASE_URL ?? ""))(
  "trip routes with the local database",
  () => {
    // Unique per run, so cleanup only removes this run's own trips.
    const marker = `routes-test-${randomUUID()}`;
    const trip = {
      destination: {
        name: marker,
        placeId: "place-hd",
        location: { lat: 49.4, lng: 8.69 },
      },
      startDate: "2030-06-14",
      endDate: "2030-06-16",
      group: { adults: 2, childrenAges: [5, 8] },
      accommodation: {
        name: "Hotel Europa",
        placeId: "place-hotel",
        location: { lat: 49.41, lng: 8.7 },
      },
      activities: [
        { day: "2030-06-14", time: "10:00", name: "Castle" },
        { day: "2030-06-15", name: "Boat tour" },
      ],
    };

    async function createViaRoute() {
      const response = await POST(
        new Request("http://localhost/api/v1/trips", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(trip),
        }),
      );
      expect(response.status).toBe(201);
      return createTripResponseSchema.parse(await response.json());
    }

    function getViaRoute(token: string) {
      return GET(new Request(`http://localhost/api/v1/trips/${token}`), {
        params: Promise.resolve({ token }),
      });
    }

    beforeAll(() => {
      vi.stubEnv("SHARE_TOKEN_SECRET", "routes-test-secret-" + "x".repeat(32));
    });

    afterAll(async () => {
      await getDb().delete(trips).where(eq(trips.destinationName, marker));
      vi.unstubAllEnvs();
    });

    it("saves a trip with POST and reads the same trip back with GET", async () => {
      const { ownerToken, shareToken } = await createViaRoute();

      const response = await getViaRoute(ownerToken);

      expect(response.status).toBe(200);
      const body = getTripResponseSchema.parse(await response.json());
      expect(body.trip.destination.name).toBe(marker);
      expect(body.trip.group).toEqual({ adults: 2, childrenAges: [5, 8] });
      expect(body.trip.accommodation?.name).toBe("Hotel Europa");
      expect(body.trip.activities.map((a) => a.name)).toEqual([
        "Castle",
        "Boat tour",
      ]);
      expect(body.deleteAfter).toBe("2030-09-16");
      expect(body.shareToken).toBe(shareToken);
    });

    it("answers 404 for a well-formed token that belongs to no trip", async () => {
      expect((await getViaRoute("A".repeat(43))).status).toBe(404);
    });

    it("answers 404 for a malformed token", async () => {
      for (const token of ["abc", "A".repeat(42) + "+", "x".repeat(5000)]) {
        expect((await getViaRoute(token)).status).toBe(404);
      }
    });

    it("does not open the trip with the share token", async () => {
      const { shareToken } = await createViaRoute();
      expect((await getViaRoute(shareToken)).status).toBe(404);
    });

    it("gives every saved trip different tokens", async () => {
      const first = await createViaRoute();
      const second = await createViaRoute();
      expect(first.ownerToken).not.toBe(second.ownerToken);
      expect(first.shareToken).not.toBe(second.shareToken);
    });

    it("stores only hashes: no stored value equals either returned token", async () => {
      const { ownerToken, shareToken } = await createViaRoute();
      const [row] = await getDb()
        .select()
        .from(trips)
        .where(eq(trips.ownerTokenHash, hashToken(ownerToken)));

      expect(row.shareTokenHash).toBe(hashToken(shareToken));
      const everything = JSON.stringify(row);
      expect(everything).not.toContain(ownerToken);
      expect(everything).not.toContain(shareToken);
    });

    it("saves nothing when the request is invalid", async () => {
      // Same unique marker as the other tests, but 15 days long, so the request is refused.
      const tooLong = { ...trip, endDate: "2030-06-29" };
      const response = await POST(
        new Request("http://localhost/api/v1/trips", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(tooLong),
        }),
      );

      expect(response.status).toBe(400);
      // Counts only this run's own marker, so other test files cannot disturb it.
      const saved = await getDb()
        .select()
        .from(trips)
        .where(eq(trips.destinationName, marker));
      expect(saved.filter((row) => row.endDate === "2030-06-29")).toHaveLength(
        0,
      );
    });
  },
);
