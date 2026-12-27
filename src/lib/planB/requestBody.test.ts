import { describe, expect, it } from "vitest";
import { planBRequestSchema } from "@/shared/planBApi";
import {
  buildPlanBRequest,
  EMPTY_TEXT_MESSAGE,
  MAX_TEXT_LENGTH,
  reasonProblem,
  TOO_LONG_MESSAGE,
} from "./requestBody";

const base = {
  location: { lat: 49.4, lng: 8.69 },
  now: { day: "2026-06-14", time: "10:30" },
};

describe("buildPlanBRequest (REQ-2.1, 2.2, 2.5)", () => {
  it("builds a request for a reason button alone, without a text key", () => {
    const built = buildPlanBRequest({
      ...base,
      reason: { type: "rain", text: "" },
    });
    expect(built).toEqual({
      ok: true,
      request: { disruption: { type: "rain" }, ...base },
    });
  });
  it("sends the typed text together with a reason, trimmed", () => {
    const built = buildPlanBRequest({
      ...base,
      reason: { type: "tired", text: "  kids are asleep  " },
    });
    expect(built.ok && built.request.disruption).toEqual({
      type: "tired",
      text: "kids are asleep",
    });
  });
  it("accepts free text alone", () => {
    const built = buildPlanBRequest({
      ...base,
      reason: { type: "free_text", text: "museum is closed" },
    });
    expect(built.ok).toBe(true);
  });
  it("refuses empty and whitespace-only free text with the REQ-2.2 message", () => {
    for (const text of ["", "   "]) {
      expect(
        buildPlanBRequest({ ...base, reason: { type: "free_text", text } }),
      ).toEqual({ ok: false, message: EMPTY_TEXT_MESSAGE });
    }
    expect(EMPTY_TEXT_MESSAGE).toBe(
      "Choose a reason or describe what happened",
    );
  });
  it("accepts 300 characters and refuses 301", () => {
    expect(reasonProblem("bored", "x".repeat(MAX_TEXT_LENGTH))).toBeNull();
    expect(reasonProblem("bored", "x".repeat(MAX_TEXT_LENGTH + 1))).toBe(
      TOO_LONG_MESSAGE,
    );
  });
  it("uses the clock it is given", () => {
    const built = buildPlanBRequest({
      ...base,
      now: { day: "2026-06-15", time: "07:05" },
      reason: { type: "rain", text: "" },
    });
    expect(built.ok && built.request.now).toEqual({
      day: "2026-06-15",
      time: "07:05",
    });
  });
  it("names the affected activity by day, time and name only, and only when there is one", () => {
    const withActivity = buildPlanBRequest({
      ...base,
      reason: { type: "rain", text: "" },
      affectedActivity: {
        day: "2026-06-14",
        time: "11:00",
        name: "Castle",
        type: "outdoor",
        isPlanB: false,
        place: {
          name: "Castle",
          placeId: "p",
          location: { lat: 1, lng: 2 },
        },
      },
    });
    expect(withActivity.ok && withActivity.request.affectedActivity).toEqual({
      day: "2026-06-14",
      time: "11:00",
      name: "Castle",
    });
    const without = buildPlanBRequest({
      ...base,
      reason: { type: "rain", text: "" },
    });
    expect(without.ok && "affectedActivity" in without.request).toBe(false);
  });
  it("names the affected activity by its id when it has one, so same-named activities can't be mixed up (B-31)", () => {
    const built = buildPlanBRequest({
      ...base,
      reason: { type: "rain", text: "" },
      affectedActivity: {
        id: "22222222-2222-4222-8222-222222222222",
        day: "2026-06-14",
        time: "10:00",
        name: "Morning walk",
        type: "outdoor",
        isPlanB: false,
      },
    });
    expect(built.ok && built.request.affectedActivity).toEqual({
      id: "22222222-2222-4222-8222-222222222222",
      day: "2026-06-14",
      time: "10:00",
      name: "Morning walk",
    });
  });
  it("adds refreshOfRequestId for 'Show other options'", () => {
    const id = "6f1f1c0e-6a5b-4a7e-9c43-0d3f3a8a3b11";
    const built = buildPlanBRequest({
      ...base,
      reason: { type: "rain", text: "" },
      refreshOfRequestId: id,
    });
    expect(built.ok && built.request.refreshOfRequestId).toBe(id);
  });
  it("only builds bodies the server's schema accepts", () => {
    const built = buildPlanBRequest({
      ...base,
      reason: { type: "free_text", text: "rainy" },
    });
    expect(
      built.ok && planBRequestSchema.safeParse(built.request).success,
    ).toBe(true);
  });
});
