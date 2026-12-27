import { beforeEach, describe, expect, it, vi } from "vitest";

const queries = vi.hoisted(() => ({
  commitAccept: vi.fn(),
  findOptionOfRequest: vi.fn(),
  findRequestForAccept: vi.fn(),
  tripExists: vi.fn(),
}));
vi.mock("@/server/db/acceptQueries", () => queries);
const { findTripByOwnerTokenHash } = vi.hoisted(() => ({
  findTripByOwnerTokenHash: vi.fn(),
}));
vi.mock("@/server/db/tripQueries", () => ({ findTripByOwnerTokenHash }));

import { acceptPlanB } from "./acceptPlanB";

const token = "A".repeat(43);
const requestId = "3f1c2a52-8d0e-4f6b-9a5e-0d6d7c0b1a11";
const input = {
  optionId: "0b6f6c3e-7a35-4c21-9d0e-3f1b9a3a2f11",
  now: { day: "2030-06-14", time: "10:30" },
  affectedActivityId: null,
};

// The trip is deleted BETWEEN the steps of an accept (the token lookup worked, the request or the
// option is gone because they went with the trip). These tests fix that moment exactly, without
// depending on timing.
describe("acceptPlanB when the trip disappears between steps", () => {
  beforeEach(() => {
    Object.values(queries).forEach((fn) => fn.mockReset());
    findTripByOwnerTokenHash.mockReset();
    findTripByOwnerTokenHash.mockResolvedValue({
      trip: {
        id: "trip-1",
        anonymousTripId: "anon-1",
        startDate: "2030-06-14",
        endDate: "2030-06-16",
      },
      activities: [],
    });
  });

  it("answers not_found when the request is gone and the trip no longer exists", async () => {
    queries.findRequestForAccept.mockResolvedValue(null);
    queries.tripExists.mockResolvedValue(false);
    expect(await acceptPlanB(token, requestId, input)).toEqual({
      kind: "not_found",
    });
  });

  it("answers invalid on requestId when the request is gone but the trip still exists", async () => {
    queries.findRequestForAccept.mockResolvedValue(null);
    queries.tripExists.mockResolvedValue(true);
    expect(await acceptPlanB(token, requestId, input)).toMatchObject({
      kind: "invalid",
      path: "requestId",
    });
  });

  it("answers not_found when the option is gone and the trip no longer exists", async () => {
    queries.findRequestForAccept.mockResolvedValue({ disruptionType: "rain" });
    queries.findOptionOfRequest.mockResolvedValue(null);
    queries.tripExists.mockResolvedValue(false);
    expect(await acceptPlanB(token, requestId, input)).toEqual({
      kind: "not_found",
    });
  });

  it("answers invalid on optionId when the option is gone but the trip still exists", async () => {
    queries.findRequestForAccept.mockResolvedValue({ disruptionType: "rain" });
    queries.findOptionOfRequest.mockResolvedValue(null);
    queries.tripExists.mockResolvedValue(true);
    expect(await acceptPlanB(token, requestId, input)).toMatchObject({
      kind: "invalid",
      path: "optionId",
    });
  });

  it("never reaches the database write in those cases", async () => {
    queries.findRequestForAccept.mockResolvedValue(null);
    queries.tripExists.mockResolvedValue(false);
    await acceptPlanB(token, requestId, input);
    expect(queries.commitAccept).not.toHaveBeenCalled();
  });
});
