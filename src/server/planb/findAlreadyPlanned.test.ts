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

const noon = { day: "2030-06-14", time: "12:00" };

describe("findAlreadyPlanned", () => {
  it("returns nothing when no activity has this place ID", () => {
    expect(
      findAlreadyPlanned([at("2030-06-14", "other", "13:00")], "castle", noon),
    ).toBeUndefined();
    expect(findAlreadyPlanned([], "castle", noon)).toBeUndefined();
  });

  it("returns the day and time of a later activity today or on another day", () => {
    expect(
      findAlreadyPlanned([at("2030-06-15", "castle", "10:00")], "castle", noon),
    ).toEqual({ day: "2030-06-15", time: "10:00" });
    expect(
      findAlreadyPlanned([at("2030-06-14", "castle", "16:00")], "castle", noon),
    ).toEqual({ day: "2030-06-14", time: "16:00" });
  });

  it("leaves the time out when the activity has none", () => {
    expect(
      findAlreadyPlanned([at("2030-06-15", "castle")], "castle", noon),
    ).toEqual({ day: "2030-06-15" });
  });

  it("at noon, a 16:00 booking beats an earlier 09:00 visit at the same place", () => {
    const list = [
      at("2030-06-14", "castle", "09:00"),
      at("2030-06-14", "castle", "16:00"),
    ];
    expect(findAlreadyPlanned(list, "castle", noon)).toEqual({
      day: "2030-06-14",
      time: "16:00",
    });
    // Order in the list does not matter.
    expect(findAlreadyPlanned([...list].reverse(), "castle", noon)).toEqual({
      day: "2030-06-14",
      time: "16:00",
    });
  });

  it("an activity at exactly the current time still counts as to come", () => {
    const list = [
      at("2030-06-14", "castle", "09:00"),
      at("2030-06-14", "castle", "12:00"),
    ];
    expect(findAlreadyPlanned(list, "castle", noon)).toEqual({
      day: "2030-06-14",
      time: "12:00",
    });
  });

  it("an activity without a time today counts as still to come", () => {
    const list = [
      at("2030-06-14", "castle", "09:00"),
      at("2030-06-14", "castle"),
    ];
    expect(findAlreadyPlanned(list, "castle", noon)).toEqual({
      day: "2030-06-14",
    });
  });

  it("prefers the nearest match still to come over later ones", () => {
    const list = [
      at("2030-06-16", "castle", "09:00"),
      at("2030-06-14", "castle", "16:00"),
      at("2030-06-14", "castle", "13:00"),
      at("2030-06-13", "castle", "09:00"),
    ];
    expect(findAlreadyPlanned(list, "castle", noon)).toEqual({
      day: "2030-06-14",
      time: "13:00",
    });
  });

  it("uses the most recent earlier visit only when nothing is still to come", () => {
    expect(
      findAlreadyPlanned(
        [
          at("2030-06-12", "castle", "09:00"),
          at("2030-06-13", "castle", "09:00"),
          at("2030-06-14", "castle", "09:00"),
        ],
        "castle",
        noon,
      ),
    ).toEqual({ day: "2030-06-14", time: "09:00" });
    expect(
      findAlreadyPlanned(
        [
          at("2030-06-12", "castle", "09:00"),
          at("2030-06-13", "castle", "09:00"),
        ],
        "castle",
        noon,
      ),
    ).toEqual({ day: "2030-06-13", time: "09:00" });
  });
});
