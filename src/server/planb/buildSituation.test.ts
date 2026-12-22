import { describe, expect, it } from "vitest";
import { situationSchema } from "@/shared/situation";
import { sampleTrip } from "@/server/trips/sampleTrip";
import { buildSituation } from "./buildSituation";

const request = {
  disruption: { type: "rain" as const },
  location: { lat: 49.5, lng: 8.5 },
  now: { day: "2030-06-14", time: "09:00" },
};

describe("buildSituation", () => {
  it("takes the group and transport from the trip and the rest from the request", () => {
    const situation = buildSituation(sampleTrip, request, undefined, []);
    expect(situation.group).toEqual(sampleTrip.group);
    expect(situation.transport).toBe(sampleTrip.transport);
    expect(situation.location).toEqual(request.location);
    expect(situation.now).toEqual(request.now);
    expect(situation.disruption).toEqual(request.disruption);
    expect(situationSchema.safeParse(situation).success).toBe(true);
  });

  it("includes only today's activities, an empty commitments list and the excluded places", () => {
    const situation = buildSituation(sampleTrip, request, undefined, [
      "a",
      "b",
    ]);
    expect(situation.dayActivities.map((a) => a.name)).toEqual(["Castle"]);
    expect(situation.fixedCommitments).toEqual([]);
    expect(situation.excludedPlaceIds).toEqual(["a", "b"]);
    expect(situation.affectedActivity).toBeUndefined();
  });

  it("sets the affected activity only when there is one", () => {
    const castle = sampleTrip.activities[0];
    expect(
      buildSituation(sampleTrip, request, castle, []).affectedActivity,
    ).toEqual(castle);
  });
});
