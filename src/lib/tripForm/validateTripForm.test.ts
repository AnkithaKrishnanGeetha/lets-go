import { describe, expect, it } from "vitest";
import type { Trip } from "@/shared/trip";
import { emptyForm, type ActivityForm, type TripFormState } from "./formState";
import { castle, validForm } from "./sampleForm";
import { validateTripForm } from "./validateTripForm";

function errorsOf(state: Parameters<typeof validateTripForm>[0]) {
  const result = validateTripForm(state);
  if (result.ok) throw new Error("expected the form to be invalid");
  return result.errors;
}

function activity(changes: Partial<ActivityForm> = {}): ActivityForm {
  return {
    key: 1,
    type: "unknown",
    isPlanB: false,
    day: "2030-06-15",
    time: "",
    name: "Castle",
    placeText: "",
    place: null,
    ...changes,
  };
}

describe("a valid form", () => {
  it("gives the trip the API receives, with the defaults applied", () => {
    const result = validateTripForm(validForm());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.trip).toMatchObject({
      destination: { name: "Heidelberg", placeId: "place-hd" },
      startDate: "2030-06-14",
      endDate: "2030-06-16",
      group: { adults: 2, childrenAges: [5, 8] },
      transport: "walking_public_transport",
      autoDeleteAfterTrip: false,
      activities: [],
    });
  });

  it("accepts a trip with no children and no activities", () => {
    expect(validateTripForm(validForm({ childAges: [] })).ok).toBe(true);
  });

  it("saves an activity with only a day and a name, without a place or time", () => {
    const result = validateTripForm(
      validForm({ activities: [activity({ name: "Schloss" })] }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.trip.activities[0]).toMatchObject({
      name: "Schloss",
      type: "unknown",
    });
    expect(result.trip.activities[0].place).toBeUndefined();
    expect(result.trip.activities[0].time).toBeUndefined();
  });

  it("keeps a picked activity place and a time", () => {
    const result = validateTripForm(
      validForm({
        activities: [
          activity({ time: "10:00", place: castle, placeText: castle.name }),
        ],
      }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.trip.activities[0]).toMatchObject({
      time: "10:00",
      place: { placeId: "place-castle" },
    });
  });

  it("accepts a one-day trip, a 14-day trip and 10 people", () => {
    expect(validateTripForm(validForm({ endDate: "2030-06-14" })).ok).toBe(
      true,
    );
    expect(validateTripForm(validForm({ endDate: "2030-06-27" })).ok).toBe(
      true,
    );
    expect(
      validateTripForm(
        validForm({ adults: "5", childAges: ["1", "2", "3", "4", "5"] }),
      ).ok,
    ).toBe(true);
  });
});

describe("mandatory fields, each on its own field", () => {
  it("shows a message on every mandatory field of the empty form", () => {
    const errors = errorsOf(emptyForm());
    expect(errors).toEqual({
      destination: "Please choose a destination from the list",
      startDate: "Choose a date",
      endDate: "Choose a date",
      adults: "Enter the number of adults (1–10)",
    });
  });

  it("asks for a destination when the text was typed but no result picked", () => {
    expect(
      errorsOf(validForm({ destination: null, destinationText: "Heidel" }))
        .destination,
    ).toBe("Please choose a destination from the list");
  });

  it("asks for each missing date separately", () => {
    expect(errorsOf(validForm({ startDate: "" }))).toEqual({
      startDate: "Choose a date",
    });
    expect(errorsOf(validForm({ endDate: "" }))).toEqual({
      endDate: "Choose a date",
    });
  });

  it("rejects a date that does not exist", () => {
    expect(errorsOf(validForm({ startDate: "2030-02-30" })).startDate).toBe(
      "Choose a date",
    );
  });
});

describe("REQ-1.4 edge cases", () => {
  it("end before start: 'End date must be after start date'", () => {
    expect(
      errorsOf(validForm({ startDate: "2030-06-16", endDate: "2030-06-14" })),
    ).toEqual({ endDate: "End date must be after start date" });
  });

  it("15 days: 'Trips can be up to 14 days'", () => {
    expect(errorsOf(validForm({ endDate: "2030-06-28" }))).toEqual({
      endDate: "Trips can be up to 14 days",
    });
  });

  it("0 adults: 'At least 1 adult is needed'", () => {
    expect(errorsOf(validForm({ adults: "0" })).adults).toBe(
      "At least 1 adult is needed",
    );
  });

  it("11 people: 'A group can have up to 10 people', also when it is 11 adults", () => {
    expect(
      errorsOf(validForm({ adults: "6", childAges: ["1", "2", "3", "4", "5"] }))
        .adults,
    ).toBe("A group can have up to 10 people");
    expect(errorsOf(validForm({ adults: "11", childAges: [] })).adults).toBe(
      "A group can have up to 10 people",
    );
  });

  it.each(["", "  ", "two", "2.5", "-1"])(
    "adults %j is not a number: asks for the number of adults",
    (adults) => {
      expect(errorsOf(validForm({ adults })).adults).toBe(
        "Enter the number of adults (1–10)",
      );
    },
  );

  it.each(["", "18", "x", "-1", "5.5"])(
    "child age %j is rejected on that child only",
    (age) => {
      expect(errorsOf(validForm({ childAges: ["5", age, "8"] }))).toEqual({
        "childAges.1": "Enter an age from 0 to 17",
      });
    },
  );

  it("accepts ages 0 and 17", () => {
    expect(validateTripForm(validForm({ childAges: ["0", "17"] })).ok).toBe(
      true,
    );
  });
});

describe("several problems are shown together", () => {
  it("reports a date order error next to a missing adults number", () => {
    expect(
      errorsOf(
        validForm({
          adults: "",
          startDate: "2030-06-16",
          endDate: "2030-06-14",
        }),
      ),
    ).toEqual({
      adults: "Enter the number of adults (1–10)",
      endDate: "End date must be after start date",
    });
  });

  it("gives one message per field", () => {
    const errors = errorsOf(validForm({ adults: "0", childAges: ["x", "y"] }));
    expect(Object.keys(errors).sort()).toEqual([
      "adults",
      "childAges.0",
      "childAges.1",
    ]);
  });
});

describe("activities", () => {
  it("needs a name", () => {
    expect(
      errorsOf(validForm({ activities: [activity({ name: "   " })] })),
    ).toEqual({ "activities.0.name": "Activity name is required" });
  });

  it("needs a day", () => {
    expect(
      errorsOf(validForm({ activities: [activity({ day: "" })] })),
    ).toEqual({ "activities.0.day": "Choose a day" });
  });

  it("keeps an activity whose day falls outside new trip dates and errors on it", () => {
    const state = validForm({
      endDate: "2030-06-15",
      activities: [
        activity({ day: "2030-06-15" }),
        activity({ key: 2, day: "2030-06-16", name: "Boat" }),
      ],
    });
    expect(errorsOf(state)).toEqual({
      "activities.1.day": "Activity day must be within the trip dates",
    });
    expect(state.activities).toHaveLength(2);
  });

  it("rejects a time that is not HH:mm", () => {
    expect(
      errorsOf(validForm({ activities: [activity({ time: "25:00" })] })),
    ).toEqual({ "activities.0.time": "Use a time in the format HH:mm" });
  });

  it("rejects a place that was typed but not picked", () => {
    expect(
      errorsOf(
        validForm({
          activities: [activity({ placeText: "Heidelberger Schl" })],
        }),
      ),
    ).toEqual({
      "activities.0.place": "Choose a place from the list, or clear the box",
    });
  });

  it("accepts an empty place box (saved without a place)", () => {
    expect(
      validateTripForm(
        validForm({ activities: [activity({ placeText: "   " })] }),
      ).ok,
    ).toBe(true);
  });

  it("points at the right activity by position", () => {
    expect(
      errorsOf(
        validForm({
          activities: [
            activity(),
            activity({ key: 2, name: "" }),
            activity({ key: 3, day: "" }),
          ],
        }),
      ),
    ).toEqual({
      "activities.1.name": "Activity name is required",
      "activities.2.day": "Choose a day",
    });
  });
});

describe("edit mode: the past-days rule (REQ-1.6)", () => {
  // Stored trip: Heidelberg, 14–16 June 2030, one activity on the 14th (id CASTLE).
  const CASTLE = "00000000-0000-4000-8000-000000000020";
  const stored = {
    ...(validateTripForm(validForm()) as { ok: true; trip: Trip }).trip,
    activities: [
      {
        id: CASTLE,
        day: "2030-06-14",
        name: "Castle",
        type: "unknown" as const,
        isPlanB: false,
      },
    ],
  };
  const edit = { stored };
  const storedForm = () =>
    validForm({
      activities: [
        activity({ key: 1, id: CASTLE, day: "2030-06-14", name: "Castle" }),
      ],
    });
  function editErrors(state: TripFormState, today: string) {
    const result = validateTripForm(state, today, edit);
    if (result.ok) throw new Error("expected the form to be invalid");
    return result.errors;
  }

  it("accepts the unchanged trip during the trip", () => {
    expect(validateTripForm(storedForm(), "2030-06-15", edit).ok).toBe(true);
  });

  it("refuses a changed start date once the trip has started", () => {
    const state = { ...storedForm(), startDate: "2030-06-15" };
    expect(editErrors(state, "2030-06-15").startDate).toBe(
      "The start date can't be changed once the trip has started",
    );
  });

  it("refuses a start date before today when the trip hasn't started", () => {
    const state = { ...storedForm(), startDate: "2030-06-09" };
    expect(editErrors(state, "2030-06-10").startDate).toBe(
      "The start date can't be before today",
    );
  });

  it("refuses an end date before today", () => {
    const state = { ...storedForm(), endDate: "2030-06-14" };
    expect(editErrors(state, "2030-06-15").endDate).toBe(
      "The end date can't be before today",
    );
  });

  it("doesn't use the 14-days-in-the-past rule: a started trip whose start is 20 days back is fine", () => {
    const longAgo = {
      ...stored,
      startDate: "2030-05-27",
      endDate: "2030-06-09",
    };
    const state = validForm({ startDate: "2030-05-27", endDate: "2030-06-09" });
    expect(validateTripForm(state, "2030-06-09", { stored: longAgo }).ok).toBe(
      true,
    );
  });

  it("refuses a new activity on a past day, but not the locked stored one", () => {
    const state = {
      ...storedForm(),
      activities: [
        ...storedForm().activities,
        activity({ key: 2, day: "2030-06-14", name: "Boat" }),
      ],
    };
    const errors = editErrors(state, "2030-06-15");
    expect(errors["activities.0.day"]).toBeUndefined();
    expect(errors["activities.1.day"]).toBe(
      "Activities can't be added to past days",
    );
  });

  it("accepts a new activity today", () => {
    const state = {
      ...storedForm(),
      activities: [
        ...storedForm().activities,
        activity({ key: 2, day: "2030-06-15", name: "Boat" }),
      ],
    };
    expect(validateTripForm(state, "2030-06-15", edit).ok).toBe(true);
  });

  it("create mode still uses the 14-days rule", () => {
    const state = validForm({ startDate: "2030-05-27", endDate: "2030-06-09" });
    const result = validateTripForm(state, "2030-06-15");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.startDate).toBe(
        "The start date can't be more than 14 days in the past",
      );
    }
  });
});
