import { beforeEach, describe, expect, it, vi } from "vitest";

const { updateTrip } = vi.hoisted(() => ({ updateTrip: vi.fn() }));
vi.mock("@/server/trips/updateTrip", () => ({ updateTrip }));
vi.mock("@/server/trips/getTripByOwnerToken", () => ({
  getTripByOwnerToken: vi.fn(),
}));
const { log } = vi.hoisted(() => ({ log: vi.fn() }));
vi.mock("@/server/logging/log", () => ({ log }));

import { apiErrorSchema } from "@/shared/apiError";
import { getTripResponseSchema } from "@/shared/tripApi";
import { PATCH } from "./route";

const token = "A".repeat(43);
const trip = {
  destination: {
    name: "Lisbon",
    placeId: "place-lisbon",
    location: { lat: 38.72, lng: -9.14 },
  },
  startDate: "2030-06-13",
  endDate: "2030-06-17",
  group: { adults: 2, childrenAges: [5, 8] },
  transport: "walking_public_transport",
  autoDeleteAfterTrip: false,
  activities: [
    {
      id: "11111111-1111-4111-8111-111111111111",
      day: "2030-06-16",
      time: "10:00",
      name: "Oceanarium",
      type: "indoor",
      isPlanB: false,
    },
  ],
};
const saved = { trip, deleteAfter: "2030-09-17", shareToken: "B".repeat(43) };

function patch(
  body: unknown,
  { today = "2030-06-15", raw }: { today?: string | null; raw?: string } = {},
) {
  const query = today === null ? "" : `?today=${today}`;
  return PATCH(
    new Request(`http://localhost/api/v1/trips/${token}${query}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: raw ?? JSON.stringify(body),
    }),
    { params: Promise.resolve({ token }) },
  );
}

async function errorOf(response: Response) {
  return apiErrorSchema.parse(await response.json()).error;
}

describe("PATCH /api/v1/trips/{token}", () => {
  beforeEach(() => {
    log.mockReset();
    updateTrip.mockReset();
    updateTrip.mockResolvedValue({ kind: "saved", response: saved });
  });

  it("D1: a valid edit answers 200 with the trip as saved (ids included)", async () => {
    const response = await patch(trip);
    expect(response.status).toBe(200);
    expect(getTripResponseSchema.parse(await response.json())).toEqual(saved);
    expect(updateTrip).toHaveBeenCalledWith(
      token,
      expect.objectContaining({ startDate: "2030-06-13" }),
      "2030-06-15",
    );
  });

  it("D2: an invalid field answers 400 with the message at that field, and saves nothing", async () => {
    const response = await patch({
      ...trip,
      group: { adults: 0, childrenAges: [] },
    });
    expect(response.status).toBe(400);
    const error = await errorOf(response);
    expect(error.issues?.[0].path).toBe("group.adults");
    expect(updateTrip).not.toHaveBeenCalled();
  });

  it("D3: a change to past days answers 400 with the rule's messages at their fields", async () => {
    const issues = [
      {
        path: "startDate",
        message: "The start date can't be changed once the trip has started",
      },
      {
        path: "activities.0.day",
        message: "Activities on past days can't be changed",
      },
    ];
    updateTrip.mockResolvedValue({ kind: "refused", issues });
    const response = await patch(trip);
    expect(response.status).toBe(400);
    const error = await errorOf(response);
    expect(error.code).toBe("invalid_request");
    expect(error.message).toBe(issues[0].message);
    expect(error.issues).toEqual(issues);
  });

  it("D3: sends at most 20 messages back, like the other 400 answers", async () => {
    const issues = Array.from({ length: 50 }, (_, index) => ({
      path: `activities.${index}.day`,
      message: "Activities on past days can't be changed",
    }));
    updateTrip.mockResolvedValue({ kind: "refused", issues });
    const error = await errorOf(await patch(trip));
    expect(error.issues).toHaveLength(20);
    expect(error.issues?.[0]).toEqual(issues[0]);
  });

  it("D4: an unknown token answers 404", async () => {
    updateTrip.mockResolvedValue({ kind: "not_found" });
    const response = await patch(trip);
    expect(response.status).toBe(404);
    expect((await errorOf(response)).code).toBe("not_found");
  });

  it("D6: a missing or bad today answers 400 before anything is read", async () => {
    for (const today of [null, "15.06.2030", "2030-02-30"]) {
      const response = await patch(trip, { today });
      expect(response.status).toBe(400);
      expect((await errorOf(response)).issues?.[0].path).toBe("today");
    }
    expect(updateTrip).not.toHaveBeenCalled();
  });

  it("D6: a body that is not JSON, or too large, is refused", async () => {
    expect((await patch(undefined, { raw: "{not json" })).status).toBe(400);
    const huge = {
      ...trip,
      destination: { ...trip.destination, name: "x".repeat(200_000) },
    };
    expect((await patch(huge)).status).toBe(413);
    expect(updateTrip).not.toHaveBeenCalled();
  });

  it("D6: the same activity id twice is refused", async () => {
    const twice = {
      ...trip,
      activities: [trip.activities[0], trip.activities[0]],
    };
    const response = await patch(twice);
    expect(response.status).toBe(400);
    expect((await errorOf(response)).issues?.[0].path).toBe("activities.1.id");
  });

  it("D7: a server error answers 500 with the general message and logs no content", async () => {
    updateTrip.mockRejectedValue(new Error("Lisbon secret details"));
    const response = await patch(trip);
    expect(response.status).toBe(500);
    expect((await errorOf(response)).message).not.toContain("Lisbon");
    expect(JSON.stringify(log.mock.calls)).not.toContain("Lisbon");
  });
});
