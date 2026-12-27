import { describe, expect, it } from "vitest";
import type { Activity } from "@/shared/activity";
import type { PlanBOption } from "@/shared/planBApi";
import {
  canRefresh,
  hasFewOptions,
  initialPlanBState,
  planBReducer,
  replacementFor,
  type PlanBAction,
  type PlanBState,
} from "./session";

const place = { lat: 49.4, lng: 8.69 };
const reason = { type: "rain" as const, text: "" };
const castle: Activity = {
  day: "2026-06-14",
  time: "11:00",
  name: "Castle",
  type: "outdoor",
  isPlanB: false,
};
const option = (id: string): PlanBOption => ({
  id,
  placeId: `place-${id}`,
  name: `Place ${id}`,
  category: "museum",
  location: place,
  travelMinutes: 10,
  openingHoursToday: null,
  weather: null,
  suitableFor: "Indoor",
  beforeTime: "22:00",
  checks: {
    open: "unknown",
    reachable: "passed",
    groupFit: "passed",
    timeWindow: "passed",
  },
});

function run(actions: PlanBAction[], from = initialPlanBState): PlanBState {
  return actions.reduce(planBReducer, from);
}
const answer = (
  requestId: string,
  count: number,
  refreshCount = 0,
  affected: Activity | null = null,
): PlanBAction => ({
  type: "answered",
  requestId,
  options: Array.from({ length: count }, (_, i) => option(`${requestId}-${i}`)),
  refreshCount,
  affected,
});
const started: PlanBAction[] = [
  { type: "reason_chosen", reason, affected: castle },
  { type: "location_chosen", location: place },
  { type: "begin_first" },
];

describe("planBReducer: first request", () => {
  it("goes reason -> location -> waiting -> options and shows the first set", () => {
    let state = run([{ type: "reason_chosen", reason, affected: castle }]);
    expect(state.step).toBe("location");
    state = run([{ type: "location_chosen", location: place }], state);
    state = run([{ type: "begin_first" }], state);
    expect(state).toMatchObject({ step: "waiting", busy: true });
    state = run([answer("r1", 3)], state);
    expect(state).toMatchObject({
      step: "options",
      busy: false,
      shown: 0,
      latestRequestId: "r1",
      affected: castle,
    });
    expect(state.sets).toHaveLength(1);
  });
  it("ignores a second start while a request is on its way (one request)", () => {
    const waiting = run(started);
    expect(planBReducer(waiting, { type: "begin_first" })).toBe(waiting);
  });
  it("skips the location step when the location is already known", () => {
    const state = run([...started, answer("r1", 2), { type: "change_reason" }]);
    expect(state.location).toEqual(place);
    expect(
      planBReducer(state, {
        type: "reason_chosen",
        reason,
        affected: castle,
      }).step,
    ).toBe("reason"); // the hook sends straight away
  });
  it("shows 'none' when the first request has no options", () => {
    expect(run([...started, answer("r1", 0)]).step).toBe("none");
  });
  it("flags one option as 'only a few options fit right now'", () => {
    expect(hasFewOptions(run([...started, answer("r1", 1)]))).toBe(true);
    expect(hasFewOptions(run([...started, answer("r1", 2)]))).toBe(false);
  });
});

describe("planBReducer: show other options (REQ-2.5)", () => {
  const afterFirst = run([...started, answer("r1", 3)]);

  it("adds a set, shows it and names the newest request next", () => {
    const state = run(
      [{ type: "begin_refresh" }, answer("r2", 3, 1)],
      afterFirst,
    );
    expect(state.sets.map((set) => set.requestId)).toEqual(["r1", "r2"]);
    expect(state).toMatchObject({
      shown: 1,
      latestRequestId: "r2",
      refreshCount: 1,
    });
  });
  it("steps back to an earlier set and forward again", () => {
    const two = run(
      [{ type: "begin_refresh" }, answer("r2", 3, 1)],
      afterFirst,
    );
    const back = planBReducer(two, { type: "earlier" });
    expect(back.shown).toBe(0);
    expect(planBReducer(back, { type: "earlier" }).shown).toBe(0);
    expect(planBReducer(back, { type: "newer" }).shown).toBe(1);
  });
  it("jumps to the newest set when refreshing from an earlier one", () => {
    const two = run(
      [{ type: "begin_refresh" }, answer("r2", 3, 1)],
      afterFirst,
    );
    const state = run(
      [{ type: "earlier" }, { type: "begin_refresh" }, answer("r3", 3, 2)],
      two,
    );
    expect(state.shown).toBe(2);
    expect(state.latestRequestId).toBe("r3");
  });
  it("shows 'that's all' without a request after 3 refreshes", () => {
    const three = run(
      [
        { type: "begin_refresh" },
        answer("r2", 3, 1),
        { type: "begin_refresh" },
        answer("r3", 3, 2),
        { type: "begin_refresh" },
        answer("r4", 3, 3),
      ],
      afterFirst,
    );
    expect(canRefresh(three)).toBe(false);
    const state = planBReducer(three, { type: "begin_refresh" });
    expect(state).toMatchObject({ step: "all_found", busy: false });
    expect(state.sets).toHaveLength(4);
  });
  it("shows 'that's all' when a refresh finds nothing new, keeping the earlier sets", () => {
    const state = run(
      [{ type: "begin_refresh" }, answer("r2", 0, 1)],
      afterFirst,
    );
    expect(state.step).toBe("all_found");
    expect(state.sets).toHaveLength(1);
  });
  it("treats the server's refresh_limit_reached like 'that's all'", () => {
    const state = run(
      [
        { type: "begin_refresh" },
        {
          type: "failed",
          error: { kind: "refresh_limit_reached", message: "x" },
        },
      ],
      afterFirst,
    );
    expect(state.step).toBe("all_found");
  });
});

describe("planBReducer: way back after 'that's all' and stale errors", () => {
  const afterFirst = run([...started, answer("r1", 3)]);

  it("an empty refresh keeps the one set reachable with show_options", () => {
    const empty = run(
      [{ type: "begin_refresh" }, answer("r2", 0, 1)],
      afterFirst,
    );
    expect(empty.step).toBe("all_found");
    const back = planBReducer(empty, { type: "show_options" });
    expect(back).toMatchObject({ step: "options", shown: 0 });
    expect(back.sets[0].requestId).toBe("r1");
  });
  it("with several sets show_options goes to the newest, not the one before", () => {
    const two = run(
      [
        { type: "begin_refresh" },
        answer("r2", 3, 1),
        { type: "begin_refresh" },
        answer("r3", 0, 2),
      ],
      afterFirst,
    );
    expect(two.step).toBe("all_found");
    expect(planBReducer(two, { type: "show_options" })).toMatchObject({
      step: "options",
      shown: 1,
    });
  });
  it("show_options does nothing when there are no sets", () => {
    expect(planBReducer(initialPlanBState, { type: "show_options" })).toBe(
      initialPlanBState,
    );
  });
  it("moving to an earlier or newer set clears an old error message", () => {
    const two = run(
      [{ type: "begin_refresh" }, answer("r2", 3, 1)],
      afterFirst,
    );
    const failed = run(
      [
        { type: "begin_refresh" },
        { type: "failed", error: { kind: "generic", message: "Oops" } },
      ],
      two,
    );
    expect(failed.error?.message).toBe("Oops");
    expect(planBReducer(failed, { type: "earlier" }).error).toBeNull();
    const back = planBReducer(failed, { type: "earlier" });
    expect(planBReducer(back, { type: "newer" }).error).toBeNull();
  });
});

describe("planBReducer: Next up and the location loading state", () => {
  it("keeps the activity that was shown as Next up, also through Change location", () => {
    const afterFirst = run([...started, answer("r1", 3)]);
    expect(afterFirst.affected).toEqual(castle);
    expect(
      planBReducer(afterFirst, { type: "change_location" }).affected,
    ).toEqual(castle);
    expect(planBReducer(afterFirst, { type: "change_reason" }).affected).toBe(
      null,
    );
  });
  it("shows 'locating' until the device answers, fails or another place is chosen", () => {
    const asking = run([
      { type: "reason_chosen", reason, affected: null },
      { type: "locating" },
    ]);
    expect(asking.locating).toBe(true);
    expect(planBReducer(asking, { type: "location_failed" })).toMatchObject({
      locating: false,
      locationFailed: true,
    });
    expect(
      planBReducer(asking, { type: "location_chosen", location: place })
        .locating,
    ).toBe(false);
  });
});

describe("planBReducer: change reason / location and errors", () => {
  const afterFirst = run([...started, answer("r1", 3)]);

  it("'Change reason' drops the sets and starts a new session", () => {
    const state = planBReducer(afterFirst, { type: "change_reason" });
    expect(state).toMatchObject({
      step: "reason",
      sets: [],
      latestRequestId: null,
      refreshCount: 0,
      reason: null,
    });
  });
  it("'Change location' drops the sets, forgets the place and keeps the reason", () => {
    const state = planBReducer(afterFirst, { type: "change_location" });
    expect(state).toMatchObject({
      step: "location",
      sets: [],
      location: null,
      reason,
    });
  });
  it("a failed first request shows the error step; the same call can be repeated", () => {
    const failed = run([
      ...started,
      { type: "failed", error: { kind: "generic", message: "Oops" } },
    ]);
    expect(failed).toMatchObject({ step: "error", busy: false });
    const again = planBReducer(failed, {
      type: "begin_first",
    });
    expect(again).toMatchObject({ step: "waiting", busy: true, error: null });
  });
  it("a failed refresh keeps the cards with the message above them (rate limit: message only)", () => {
    const state = run(
      [
        { type: "begin_refresh" },
        { type: "failed", error: { kind: "rate_limited", message: "Wait" } },
      ],
      afterFirst,
    );
    expect(state).toMatchObject({ step: "options", busy: false });
    expect(state.error?.message).toBe("Wait");
    expect(canRefresh(state)).toBe(true);
  });
  it("remembers a device-location failure until a location is chosen", () => {
    const failed = run([{ type: "location_failed" }]);
    expect(failed.locationFailed).toBe(true);
    expect(
      planBReducer(failed, { type: "location_chosen", location: place })
        .locationFailed,
    ).toBe(false);
  });
});

describe("planBReducer: busy guard (B-20)", () => {
  const waiting = run(started);
  it("ignores a reason, change reason or change location while a request is on its way", () => {
    expect(
      planBReducer(waiting, { type: "reason_chosen", reason, affected: null }),
    ).toBe(waiting);
    expect(planBReducer(waiting, { type: "change_reason" })).toBe(waiting);
    expect(planBReducer(waiting, { type: "change_location" })).toBe(waiting);
  });
  it("accepts them again once the answer is in", () => {
    const done = run([answer("r1", 2)], waiting);
    expect(planBReducer(done, { type: "change_reason" }).step).toBe("reason");
  });
});

describe("planBReducer: direct start without the location step (B-27, F23)", () => {
  it("waits at once and says in the waiting state where the location goes", () => {
    const state = run([
      { type: "reason_chosen", reason, affected: castle, direct: true },
    ]);
    expect(state).toMatchObject({
      step: "waiting",
      busy: true,
      inFlight: "first",
      discloseInWaiting: true,
      affected: castle,
    });
  });
  it("does not show the extra line after the location step was used", () => {
    expect(run(started).discloseInWaiting).toBe(false);
  });
  it("keeps the line when the request is sent after a direct start", () => {
    const state = run([
      { type: "reason_chosen", reason, affected: castle, direct: true },
      { type: "location_chosen", location: place },
      answer("r1", 2),
    ]);
    expect(state).toMatchObject({ step: "options", location: place });
  });
  it("falls back to the location step with a message when the device gives nothing", () => {
    const state = run([
      { type: "reason_chosen", reason, affected: castle, direct: true },
      { type: "direct_failed" },
    ]);
    expect(state).toMatchObject({
      step: "location",
      busy: false,
      locationFailed: true,
      discloseInWaiting: false,
    });
  });
});

describe("planBReducer: the rain fallback is not reused (REQ-2.1, decision 24)", () => {
  it("drops a location the traveller did not choose and shows the location step", () => {
    const afterRain = run([
      { type: "reason_chosen", reason, affected: castle, direct: true },
      { type: "location_chosen", location: place },
      answer("r1", 2),
      { type: "change_reason" },
    ]);
    const state = planBReducer(afterRain, {
      type: "reason_chosen",
      reason: { type: "tired", text: "" },
      affected: null,
      forgetLocation: true,
    });
    expect(state).toMatchObject({ step: "location", location: null });
  });
});

describe("planBReducer: after a choice (REQ-2.6, PR #36 review)", () => {
  const museum: Activity = {
    day: "2026-06-14",
    time: "10:00",
    name: "Museum A",
    type: "indoor",
    isPlanB: true,
  };
  it("names the activity the plan now holds, also after Change location", () => {
    const afterChoice = run([...started, answer("r1", 2)]);
    const state = run(
      [{ type: "accepted", activity: museum }, { type: "change_location" }],
      afterChoice,
    );
    expect(state).toMatchObject({ step: "location", affected: museum });
  });
});

describe("planBReducer: Try again keeps the location sentence (decision 24)", () => {
  it("keeps it after a failed direct start", () => {
    const failed = run([
      { type: "reason_chosen", reason, affected: castle, direct: true },
      { type: "location_chosen", location: place },
      { type: "failed", error: { kind: "generic", message: "x" } },
    ]);
    expect(run([{ type: "begin_first" }], failed).discloseInWaiting).toBe(true);
  });
  it("stays off after the location step", () => {
    const failed = run([
      ...started,
      { type: "failed", error: { kind: "generic", message: "x" } },
    ]);
    expect(run([{ type: "begin_first" }], failed).discloseInWaiting).toBe(
      false,
    );
  });
});

describe("planBReducer: the plan changed (C4)", () => {
  it("after a reload the session is about the fresh copy, or no activity when it was deleted", () => {
    const failed = run([
      ...started,
      {
        type: "failed",
        error: { kind: "plan_changed", message: "Your plan changed" },
      },
    ]);
    expect(failed.step).toBe("error");
    const moved = { ...castle, time: "12:00" };
    expect(
      planBReducer(failed, { type: "plan_reloaded", affected: moved }).affected,
    ).toEqual(moved);
    expect(
      planBReducer(failed, { type: "plan_reloaded", affected: null }).affected,
    ).toBeNull();
  });
});

describe("replacementFor (REQ-2.6, decision #46)", () => {
  const lunch: Activity = { ...castle, id: "l1", name: "Lunch", time: "13:00" };
  const museum: Activity = {
    ...castle,
    id: "m1",
    name: "Museum",
    isPlanB: true,
  };

  it("is the set's own activity, or null (added) when the set names none", () => {
    expect(replacementFor({ chosen: null }, { affected: lunch })).toEqual(
      lunch,
    );
    expect(replacementFor({ chosen: null }, { affected: null })).toBeNull();
    expect(replacementFor({ chosen: null }, undefined)).toBeNull();
  });

  it("after a choice in the session, is that Plan B activity for every set", () => {
    expect(replacementFor({ chosen: museum }, { affected: lunch })).toEqual(
      museum,
    );
  });

  it("a set keeps what its own answer named, and a choice is remembered until a new session", () => {
    const withSets = run([
      ...started,
      answer("r1", 2, 0, castle),
      { type: "begin_refresh" },
      answer("r2", 2, 1, lunch),
    ]);
    expect(withSets.sets.map((set) => set.affected?.name)).toEqual([
      "Castle",
      "Lunch",
    ]);
    const afterChoice = planBReducer(withSets, {
      type: "accepted",
      activity: museum,
    });
    expect(afterChoice.chosen).toEqual(museum);
    expect(
      planBReducer(afterChoice, {
        type: "reason_chosen",
        reason,
        affected: null,
      }).chosen,
    ).toBeNull();
  });
});
