import { describe, expect, it } from "vitest";
import { ApiClientError } from "@/lib/apiClient";
import {
  acceptErrorFrom,
  acceptErrorToShow,
  notFoundError,
  planBErrorFrom,
  planBErrorTexts,
} from "./errors";

describe("planBErrorFrom", () => {
  it("says offline for a network failure (status 0)", () => {
    expect(planBErrorFrom(new ApiClientError("x", 0))).toEqual({
      kind: "offline",
      message: planBErrorTexts.offline,
    });
  });
  it("shows the server's rate-limit message", () => {
    const error = new ApiClientError(
      "Please wait a few minutes.",
      429,
      [],
      "rate_limited",
    );
    expect(planBErrorFrom(error)).toEqual({
      kind: "rate_limited",
      message: "Please wait a few minutes.",
    });
  });
  it("a 400 about the named activity means the plan changed: the specific message", () => {
    for (const message of [
      "Your plan changed while we were looking. Please try again.",
      "That activity is not on today's plan.",
    ]) {
      const error = new ApiClientError(
        message,
        400,
        [{ path: "affectedActivity", message }],
        "invalid_request",
      );
      expect(planBErrorFrom(error)).toEqual({
        kind: "plan_changed",
        message: planBErrorTexts.planChanged,
      });
    }
  });

  it("another 400 stays the general message", () => {
    const error = new ApiClientError(
      "x",
      400,
      [{ path: "location", message: "x" }],
      "invalid_request",
    );
    expect(planBErrorFrom(error).kind).toBe("generic");
  });

  it("maps outside_trip_dates and refresh_limit_reached by code", () => {
    expect(
      planBErrorFrom(new ApiClientError("x", 400, [], "outside_trip_dates")),
    ).toMatchObject({ kind: "outside_trip_dates" });
    expect(
      planBErrorFrom(new ApiClientError("x", 400, [], "refresh_limit_reached")),
    ).toMatchObject({ kind: "refresh_limit_reached" });
  });
  it("uses the trip-days sentence with the dates for outside_trip_dates", () => {
    const sentence =
      "Plan B works on your trip days (14–17 June). To change your dates, edit your trip.";
    expect(
      planBErrorFrom(
        new ApiClientError("x", 400, [], "outside_trip_dates"),
        sentence,
      ),
    ).toEqual({ kind: "outside_trip_dates", message: sentence });
  });
  it("keeps a 404 ambiguous until the trip is checked", () => {
    expect(
      planBErrorFrom(new ApiClientError("x", 404, [], "not_found")).kind,
    ).toBe("not_found");
    expect(notFoundError(true)).toEqual({
      kind: "unavailable",
      message: "Plan B isn't available yet.",
    });
    expect(notFoundError(false)).toEqual({
      kind: "trip_gone",
      message: "This trip no longer exists.",
    });
  });
  it("falls back to the generic message for anything else", () => {
    expect(planBErrorFrom(new ApiClientError("x", 500)).kind).toBe("generic");
    expect(planBErrorFrom(new Error("boom")).kind).toBe("generic");
  });
});

describe("acceptErrorFrom (REQ-2.6)", () => {
  it("a 400 about the shown replacement means the plan changed while choosing (decision #46)", () => {
    const message =
      "Your plan changed while you were choosing. Please look for Plan B again.";
    const error = new ApiClientError(
      message,
      400,
      [{ path: "affectedActivityId", message }],
      "invalid_request",
    );
    expect(acceptErrorFrom(error)).toEqual({
      kind: "plan_changed",
      message: planBErrorTexts.planChangedWhileChoosing,
    });
  });

  it("says you are offline", () => {
    expect(acceptErrorFrom(new ApiClientError("x", 0))).toMatchObject({
      kind: "offline",
    });
  });
  it("keeps a 404 ambiguous until the trip is checked (Plan B off or trip gone)", () => {
    expect(
      acceptErrorFrom(new ApiClientError("x", 404, [], "not_found")).kind,
    ).toBe("not_found");
  });
  it("uses the trip-days sentence outside the trip dates", () => {
    expect(
      acceptErrorFrom(
        new ApiClientError("x", 400, [], "outside_trip_dates"),
        "Dates!",
      ),
    ).toEqual({ kind: "outside_trip_dates", message: "Dates!" });
  });
  it("asks to start again when the request or option is not this trip's", () => {
    expect(
      acceptErrorFrom(new ApiClientError("x", 400, [], "invalid_request")),
    ).toMatchObject({
      kind: "generic",
      message: expect.stringContaining("start Plan B again"),
    });
  });
  it("falls back to the generic message", () => {
    expect(acceptErrorFrom(new ApiClientError("x", 500)).kind).toBe("generic");
    expect(acceptErrorFrom(new Error("boom")).kind).toBe("generic");
  });
});

describe("acceptErrorToShow", () => {
  const failure = {
    requestId: "r1",
    error: { kind: "offline" as const, message: "Offline" },
  };
  it("shows the error while its own set is on screen", () => {
    expect(acceptErrorToShow(failure, "r1")).toBe(failure.error);
  });
  it("hides it for another set, or when there is none", () => {
    expect(acceptErrorToShow(failure, "r2")).toBeNull();
    expect(acceptErrorToShow(failure, undefined)).toBeNull();
    expect(acceptErrorToShow(null, "r1")).toBeNull();
  });
});
