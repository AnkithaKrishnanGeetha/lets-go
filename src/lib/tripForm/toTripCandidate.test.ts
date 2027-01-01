import { describe, expect, it } from "vitest";
import { emptyForm } from "./formState";
import { castle, heidelberg, validForm } from "./sampleForm";
import { toTripCandidate, wholeNumber } from "./toTripCandidate";

describe("wholeNumber", () => {
  it("reads digits, with spaces around", () => {
    expect(wholeNumber("2")).toBe(2);
    expect(wholeNumber(" 10 ")).toBe(10);
    expect(wholeNumber("0")).toBe(0);
  });

  it.each(["", "  ", "two", "2.5", "-1", "1e3", "2 3"])(
    "rejects %j",
    (text) => {
      expect(wholeNumber(text)).toBeNull();
    },
  );
});

describe("toTripCandidate", () => {
  it("builds the object the trip schema checks", () => {
    const state = validForm({
      transport: "car",
      autoDeleteAfterTrip: true,
      activities: [
        {
          key: 1,
          type: "unknown",
          isPlanB: false,
          day: "2030-06-15",
          time: "10:00",
          name: "Castle",
          placeText: "Heidelberg Castle",
          place: castle,
        },
      ],
    });
    expect(toTripCandidate(state)).toEqual({
      destination: heidelberg,
      startDate: "2030-06-14",
      endDate: "2030-06-16",
      group: { adults: 2, childrenAges: [5, 8] },
      transport: "car",
      autoDeleteAfterTrip: true,
      activities: [
        {
          id: undefined,
          day: "2030-06-15",
          time: "10:00",
          name: "Castle",
          place: castle,
          type: "unknown",
          isPlanB: false,
        },
      ],
    });
  });

  it("leaves out an empty time, a missing place and a missing destination", () => {
    const candidate = toTripCandidate(
      validForm({
        destination: null,
        activities: [
          {
            key: 1,
            type: "unknown",
            isPlanB: false,
            day: "2030-06-15",
            time: "",
            name: "Walk",
            placeText: "",
            place: null,
          },
        ],
      }),
    );
    expect(candidate.destination).toBeUndefined();
    expect(candidate.activities[0].time).toBeUndefined();
    expect(candidate.activities[0].place).toBeUndefined();
  });

  it("sends a stored activity's id, type and Plan B mark back unchanged (REQ-1.6)", () => {
    const candidate = toTripCandidate(
      validForm({
        activities: [
          {
            key: 7,
            id: "0f9a3c1e-5b7d-4e2a-9c8b-1a2b3c4d5e6f",
            type: "outdoor",
            isPlanB: true,
            day: "2030-06-15",
            time: "",
            name: "Park",
            placeText: "",
            place: null,
          },
        ],
      }),
    );
    expect(candidate.activities[0]).toMatchObject({
      id: "0f9a3c1e-5b7d-4e2a-9c8b-1a2b3c4d5e6f",
      type: "outdoor",
      isPlanB: true,
    });
    expect(candidate.activities[0]).not.toHaveProperty("key");
  });

  it("uses a harmless placeholder for a count or age that is not a number", () => {
    const candidate = toTripCandidate(
      validForm({ adults: "abc", childAges: ["", "x"] }),
    );
    expect(candidate.group).toEqual({ adults: 1, childrenAges: [0, 0] });
  });

  it("works on the empty form", () => {
    expect(() => toTripCandidate(emptyForm())).not.toThrow();
  });
});
