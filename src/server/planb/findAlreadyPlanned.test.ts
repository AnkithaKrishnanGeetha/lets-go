import { describe, expect, it } from "vitest";
import { makeActivity } from "../../../test/fixtures/situation";
import { findAlreadyPlanned } from "./findAlreadyPlanned";

function at(day: string, placeId: string, time?: string) {
  return makeActivity({
    day,
    ...(time && { time }),
    place: { name: "A place", placeId, location: { lat: 1, lng: 2 } },
  });
}

describe("findAlreadyPlanned", () => {
  it("returns nothing when no activity has this place ID", () => {
    expect(
      findAlreadyPlanned(
        [at("2030-06-14", "other", "10:00")],
        "castle",
        "2030-06-14",
      ),
    ).toBeUndefined();
    expect(findAlreadyPlanned([], "castle", "2030-06-14")).toBeUndefined();
  });

  it("returns the day and time of a later activity today or on another day", () => {
    expect(
      findAlreadyPlanned(
        [at("2030-06-15", "castle", "10:00")],
        "castle",
        "2030-06-14",
      ),
    ).toEqual({ day: "2030-06-15", time: "10:00" });
  });

  it("leaves the time out when the activity has none", () => {
    expect(
      findAlreadyPlanned([at("2030-06-15", "castle")], "castle", "2030-06-14"),
    ).toEqual({ day: "2030-06-15" });
  });

  it("prefers the nearest match from today on, then the most recent past one", () => {
    const list = [
      at("2030-06-13", "castle", "09:00"),
      at("2030-06-16", "castle", "09:00"),
      at("2030-06-14", "castle", "16:00"),
      at("2030-06-14", "castle", "13:00"),
    ];
    expect(findAlreadyPlanned(list, "castle", "2030-06-14")).toEqual({
      day: "2030-06-14",
      time: "13:00",
    });
    expect(
      findAlreadyPlanned(
        [
          at("2030-06-12", "castle", "09:00"),
          at("2030-06-13", "castle", "09:00"),
        ],
        "castle",
        "2030-06-14",
      ),
    ).toEqual({ day: "2030-06-13", time: "09:00" });
  });

  it("puts an activity without a time after timed ones on the same day", () => {
    const list = [
      at("2030-06-14", "castle"),
      at("2030-06-14", "castle", "20:00"),
    ];
    expect(findAlreadyPlanned(list, "castle", "2030-06-14")).toEqual({
      day: "2030-06-14",
      time: "20:00",
    });
  });
});
