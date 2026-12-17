import type { Activity } from "../../src/shared/activity";
import type { Situation } from "../../src/shared/situation";

/** A valid daytime Situation (rain, family with two children), for tests only. */
export function makeSituation(overrides: Partial<Situation> = {}): Situation {
  return {
    group: { adults: 2, childrenAges: [5, 8] },
    transport: "walking_public_transport",
    disruption: { type: "rain" },
    now: { day: "2026-06-14", time: "11:30" },
    location: { lat: 49.4077, lng: 8.6908 },
    dayActivities: [],
    fixedCommitments: [],
    excludedOptionIds: [],
    ...overrides,
  };
}

export function makeActivity(overrides: Partial<Activity> = {}): Activity {
  return {
    day: "2026-06-14",
    name: "Activity",
    type: "unknown",
    isPlanB: false,
    ...overrides,
  };
}
