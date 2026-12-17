import { describe, expect, it } from "vitest";
import type { DisruptionType } from "@/shared/common";
import { checkReachable } from "./checkReachable";

const limits: [DisruptionType, number][] = [
  ["rain", 30],
  ["tired", 15],
  ["sick", 15],
  ["bored", 30],
  ["traffic", 20],
  ["free_text", 30],
];

describe("checkReachable", () => {
  it.each(limits)(
    "%s: passes within and at the %i-minute limit",
    (type, limit) => {
      expect(checkReachable(limit - 1, type)).toBe("passed");
      expect(checkReachable(limit, type)).toBe("passed");
    },
  );

  it.each(limits)(
    "%s: fails one minute over the %i-minute limit",
    (type, limit) => {
      expect(checkReachable(limit + 1, type)).toBe("failed");
    },
  );
});
