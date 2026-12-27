import { describe, expect, it } from "vitest";
import {
  MAX_REFRESHES,
  acceptPlanBRequestSchema,
  acceptPlanBResponseSchema,
  planBRequestSchema,
  planBResponseSchema,
} from "./planBApi";

const request = {
  disruption: { type: "rain" },
  location: { lat: 49.4, lng: 8.69 },
  now: { day: "2030-06-14", time: "09:00" },
};
const option = {
  id: "opt-1",
  placeId: "place-1",
  name: "Technik Museum",
  category: "museum",
  location: { lat: 49.41, lng: 8.67 },
  travelMinutes: 12,
  openingHoursToday: { opensAt: "09:00", closesAt: "18:00" },
  weather: null,
  suitableFor: "Indoor",
  beforeTime: "14:00",
  checks: {
    open: "passed",
    reachable: "passed",
    groupFit: "passed",
    timeWindow: "passed",
  },
};
const requestId = "3f1c2a52-8d0e-4f6b-9a5e-0d6d7c0b1a11";

describe("planBRequestSchema", () => {
  it("accepts a reason button, with and without text", () => {
    expect(planBRequestSchema.safeParse(request).success).toBe(true);
    expect(
      planBRequestSchema.safeParse({
        ...request,
        disruption: { type: "tired", text: "kid is cranky" },
      }).success,
    ).toBe(true);
  });

  it("accepts free text of 300 characters and rejects 301", () => {
    const free = (text: string) => ({
      ...request,
      disruption: { type: "free_text", text },
    });
    expect(planBRequestSchema.safeParse(free("a".repeat(300))).success).toBe(
      true,
    );
    expect(planBRequestSchema.safeParse(free("a".repeat(301))).success).toBe(
      false,
    );
  });

  it("rejects free text without text with the REQ-2.2 message", () => {
    const result = planBRequestSchema.safeParse({
      ...request,
      disruption: { type: "free_text", text: "  " },
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.map((i) => i.message)).toContain(
        "Choose a reason or describe what happened",
      );
    }
  });

  it("rejects an unknown reason, a bad date or time, and extra fields (the group is never sent)", () => {
    for (const bad of [
      { ...request, disruption: { type: "hungry" } },
      { ...request, now: { day: "2030-02-31", time: "09:00" } },
      { ...request, now: { day: "2030-06-14", time: "9am" } },
      { ...request, group: { adults: 2, childrenAges: [] } },
    ]) {
      expect(planBRequestSchema.safeParse(bad).success).toBe(false);
    }
  });

  it("takes an optional affected activity (day, time, name) and an optional refresh request ID", () => {
    const withBoth = {
      ...request,
      affectedActivity: { day: "2030-06-14", time: "10:00", name: "Castle" },
      refreshOfRequestId: requestId,
    };
    expect(planBRequestSchema.safeParse(withBoth).success).toBe(true);
    expect(
      planBRequestSchema.safeParse({ ...request, refreshOfRequestId: "nope" })
        .success,
    ).toBe(false);
    expect(
      planBRequestSchema.safeParse({
        ...request,
        affectedActivity: { day: "2030-06-14", time: "10:00" },
      }).success,
    ).toBe(false);
  });
});

describe("planBResponseSchema", () => {
  const response = {
    requestId,
    affectedActivity: null,
    options: [option],
    refreshCount: 0,
  };

  it("names the activity the options replace (with its id), or null; never leaves it out (decision #46)", () => {
    const lunch = {
      id: "11111111-1111-4111-8111-111111111111",
      day: "2030-06-14",
      time: "13:00",
      name: "Lunch",
      type: "unknown",
      isPlanB: false,
    };
    expect(
      planBResponseSchema.safeParse({ ...response, affectedActivity: lunch })
        .success,
    ).toBe(true);
    expect(
      planBResponseSchema.safeParse({
        ...response,
        affectedActivity: undefined,
      }).success,
    ).toBe(false);
  });

  it("accepts 0 to 3 options, with the optional 'Already planned' note", () => {
    expect(planBResponseSchema.safeParse(response).success).toBe(true);
    expect(
      planBResponseSchema.safeParse({ ...response, options: [] }).success,
    ).toBe(true);
    expect(
      planBResponseSchema.safeParse({
        ...response,
        options: [
          { ...option, alreadyPlanned: { day: "2030-06-15", time: "10:00" } },
          { ...option, alreadyPlanned: { day: "2030-06-15" } },
        ],
      }).success,
    ).toBe(true);
  });

  it("rejects 4 options, a refresh count above the limit and unknown fields", () => {
    expect(
      planBResponseSchema.safeParse({
        ...response,
        options: [option, option, option, option],
      }).success,
    ).toBe(false);
    expect(
      planBResponseSchema.safeParse({
        ...response,
        refreshCount: MAX_REFRESHES + 1,
      }).success,
    ).toBe(false);
    expect(
      planBResponseSchema.safeParse({ ...response, extra: 1 }).success,
    ).toBe(false);
  });
});

describe("acceptPlanBRequestSchema", () => {
  const accept = {
    optionId: "0b6f6c3e-7a35-4c21-9d0e-3f1b9a3a2f11",
    now: { day: "2030-06-14", time: "10:30" },
    affectedActivity: null,
  };

  it("needs what the confirmation showed: id, day, time and name, or null (decision #46)", () => {
    const lunch = {
      id: "11111111-1111-4111-8111-111111111111",
      day: "2030-06-14",
      time: "13:00",
      name: "Lunch",
    };
    expect(
      acceptPlanBRequestSchema.safeParse({ ...accept, affectedActivity: lunch })
        .success,
    ).toBe(true);
    expect(
      acceptPlanBRequestSchema.safeParse({
        ...accept,
        affectedActivity: undefined,
      }).success,
    ).toBe(false);
    // An id alone is not enough: an edit keeps ids, so the content is compared too.
    expect(
      acceptPlanBRequestSchema.safeParse({
        ...accept,
        affectedActivity: { id: lunch.id },
      }).success,
    ).toBe(false);
    expect(
      acceptPlanBRequestSchema.safeParse({
        ...accept,
        affectedActivity: { ...lunch, id: undefined },
      }).success,
    ).toBe(false);
  });

  it("accepts an option ID and the device's day and time", () => {
    expect(acceptPlanBRequestSchema.safeParse(accept).success).toBe(true);
  });

  it("rejects an option ID that is not a UUID", () => {
    expect(
      acceptPlanBRequestSchema.safeParse({ ...accept, optionId: "opt-1" })
        .success,
    ).toBe(false);
  });

  it("rejects a missing or wrong now", () => {
    expect(
      acceptPlanBRequestSchema.safeParse({ optionId: accept.optionId }).success,
    ).toBe(false);
    expect(
      acceptPlanBRequestSchema.safeParse({
        ...accept,
        now: { day: "2030-06-14", time: "25:00" },
      }).success,
    ).toBe(false);
  });

  it("rejects extra fields, so a caller cannot send the option itself", () => {
    expect(
      acceptPlanBRequestSchema.safeParse({ ...accept, option: { name: "x" } })
        .success,
    ).toBe(false);
  });
});

describe("acceptPlanBResponseSchema", () => {
  it("holds the saved activity", () => {
    expect(
      acceptPlanBResponseSchema.safeParse({
        activity: {
          day: "2030-06-14",
          time: "10:30",
          name: "Technik Museum",
          type: "indoor",
          isPlanB: true,
        },
      }).success,
    ).toBe(true);
    expect(acceptPlanBResponseSchema.safeParse({}).success).toBe(false);
  });
});
