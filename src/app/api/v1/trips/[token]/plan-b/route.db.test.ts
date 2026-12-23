import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { getDb } from "@/server/db/client";
import { isLocalDatabase } from "@/server/db/localDatabase";
import { events, trips } from "@/server/db/schema";
import { createTrip } from "@/server/trips/createTrip";
import { sampleTrip } from "@/server/trips/sampleTrip";
import { planBResponseSchema } from "@/shared/planBApi";

// The real route, service and engine run; only Google is replaced by fake providers.
vi.mock("@/server/planb/googlePlanBProviders", async () => {
  const { createFakeProviders } = await import("@/server/planb/fakeProviders");
  return { createGoogleProviders: () => createFakeProviders() };
});

import { POST } from "./route";

// `log` writes debug and info to console.log, warnings to console.warn and errors to console.error.
// All three are captured, so a leak at any level would show.
function captureLog(onLine: (line: string) => void) {
  return (["log", "warn", "error"] as const).map((method) =>
    vi.spyOn(console, method).mockImplementation((line: string) => {
      onLine(line);
    }),
  );
}

// Database test: runs against the LOCAL Supabase database only (see localDatabase.ts).
describe.skipIf(!isLocalDatabase(process.env.DATABASE_URL ?? ""))(
  "POST /api/v1/trips/{token}/plan-b with the real engine (local Supabase)",
  () => {
    const marker = `plan-b-route-${randomUUID()}`;
    let ownerToken = "";

    beforeAll(async () => {
      vi.stubEnv("SHARE_TOKEN_SECRET", "test-secret-" + "x".repeat(32));
      vi.stubEnv("LOG_LEVEL", "debug");
      vi.stubEnv("PLAN_B_ENABLED", "true");
      ownerToken = (
        await createTrip({
          ...sampleTrip,
          destination: { ...sampleTrip.destination, name: marker },
        })
      ).ownerToken;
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

    it("gives every log line of the request, engine functions included, the same request ID (F8)", async () => {
      const lines: Record<string, unknown>[] = [];
      const spies = captureLog((line) => lines.push(JSON.parse(line)));
      let response: Response;
      try {
        response = await POST(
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
      } finally {
        spies.forEach((spy) => spy.mockRestore());
      }

      expect(response.status).toBe(200);
      const body = planBResponseSchema.parse(await response.json());
      expect(body.options.length).toBeGreaterThanOrEqual(2);

      // The engine's entry point logs its own entry, exit and duration (CLAUDE.md §7.8).
      const engine = lines.filter((l) => l.file === "planb/getPlanB.ts");
      expect(engine.map((l) => l.phase)).toEqual(["enter", "exit"]);
      expect(engine[1]).toMatchObject({
        ok: true,
        durationMs: expect.any(Number),
      });

      const picker = lines.filter((l) => l.file === "planb/pickOptions.ts");
      expect(picker.length).toBeGreaterThanOrEqual(2); // enter and exit
      const service = lines.filter((l) => l.file === "planb/requestPlanB.ts");
      expect(service.length).toBeGreaterThanOrEqual(2);

      const ids = new Set(lines.map((l) => l.requestId));
      expect(ids.size).toBe(1);
      expect([...ids][0]).toEqual(expect.any(String));
    });

    it("never writes names, coordinates or free text to the log", async () => {
      const lines: string[] = [];
      const spies = captureLog((line) => lines.push(line));
      try {
        await POST(
          new Request(`http://localhost/api/v1/trips/${ownerToken}/plan-b`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              disruption: {
                type: "free_text",
                text: "Grandma wants Zwiebelkuchen",
              },
              location: { lat: 49.40771, lng: 8.69081 },
              now: { day: "2030-06-14", time: "09:00" },
            }),
          }),
          { params: Promise.resolve({ token: ownerToken }) },
        );
      } finally {
        spies.forEach((spy) => spy.mockRestore());
      }
      const all = lines.join("\n");
      for (const secret of [
        "Zwiebelkuchen",
        "49.40771",
        "8.69081",
        "Technik Museum",
        "Castle",
        ownerToken,
      ]) {
        expect(all).not.toContain(secret);
      }
    });
  },
);
