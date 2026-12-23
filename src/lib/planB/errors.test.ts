import { describe, expect, it } from "vitest";
import { ApiClientError } from "@/lib/apiClient";
import { notFoundError, planBErrorFrom, planBErrorTexts } from "./errors";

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
