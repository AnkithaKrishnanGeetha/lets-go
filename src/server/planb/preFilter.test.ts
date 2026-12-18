import { describe, expect, it, vi } from "vitest";
import { makeSituation } from "../../../test/fixtures/situation";
import type { Candidate } from "@/shared/candidate";
import { distanceKm, preFilterCandidates } from "./preFilter";

const here = { lat: 49.4077, lng: 8.6908 };
const candidate = (
  placeId: string,
  location: Candidate["location"],
  openingHoursToday: Candidate["openingHoursToday"],
): Candidate => ({
  placeId,
  name: placeId,
  category: "museum",
  location,
  openingHoursToday,
});
const OPEN = { opensAt: "09:00", closesAt: "20:00" };

describe("distanceKm", () => {
  it("is about 1.1 km for 0.01 degrees of latitude", () => {
    expect(
      distanceKm(here, { lat: here.lat + 0.01, lng: here.lng }),
    ).toBeCloseTo(1.11, 1);
  });
});

describe("preFilterCandidates", () => {
  it("keeps a near place and drops one too far away in a straight line (rain: 30 min on foot = 3 km)", () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const near = candidate(
      "near",
      { lat: here.lat + 0.01, lng: here.lng },
      OPEN,
    );
    const far = candidate("far", { lat: here.lat + 0.05, lng: here.lng }, OPEN); // ~5.5 km
    const result = preFilterCandidates([near, far], makeSituation());
    expect(result.map((c) => c.placeId)).toEqual(["near"]);
  });

  it("allows farther places by car", () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const far = candidate("far", { lat: here.lat + 0.05, lng: here.lng }, OPEN);
    expect(
      preFilterCandidates([far], makeSituation({ transport: "car" })),
    ).toHaveLength(1);
  });

  it("drops places that close before they could be open 60 minutes, keeps unknown hours", () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const loc = { lat: here.lat + 0.005, lng: here.lng };
    const closing = candidate("closing", loc, {
      opensAt: "09:00",
      closesAt: "12:00",
    }); // now 11:30
    const unknown = candidate("unknown", loc, null);
    const opensLater = candidate("later", loc, {
      opensAt: "11:50",
      closesAt: "20:00",
    });
    const result = preFilterCandidates(
      [closing, unknown, opensLater],
      makeSituation(),
    );
    expect(result.map((c) => c.placeId).sort()).toEqual(["later", "unknown"]);
  });

  it("logs how many went in and out, and nothing else about the places", () => {
    const lines: string[] = [];
    vi.spyOn(console, "log").mockImplementation(
      (l: string) => void lines.push(l),
    );
    preFilterCandidates([candidate("x", here, OPEN)], makeSituation());
    const entry = JSON.parse(lines[0]);
    expect(entry).toMatchObject({
      event: "planb.prefilter",
      countIn: 1,
      countOut: 1,
    });
    expect(lines[0]).not.toContain("49.4");
  });
});
